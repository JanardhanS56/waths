#!/usr/bin/env python3
"""Pre-commit / pre-push / CI security scanner for leaked API keys and credentials."""

import argparse
import os
import re
import subprocess
import sys
from pathlib import Path

FORBIDDEN_FILENAMES = {
    ".env",
    "credentials.json",
    "secrets.json",
    "id_rsa",
    "id_ed25519",
}

FORBIDDEN_EXTENSIONS = {".pem", ".key", ".p12", ".pfx"}

SECRET_PATTERNS = [
    ("NVIDIA NIM API Key", re.compile(r"nvapi-[A-Za-z0-9_-]{20,}")),
    ("OpenRouter API Key", re.compile(r"sk-or-v1-[A-Za-z0-9]{20,}")),
    ("Groq API Key", re.compile(r"gsk_[A-Za-z0-9]{20,}")),
    ("OpenAI / Project API Key", re.compile(r"sk-(?:proj-)?[A-Za-z0-9_-]{24,}")),
    ("Anthropic API Key", re.compile(r"sk-ant-[A-Za-z0-9_-]{20,}")),
    ("AWS Access Key ID", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("GitHub Token", re.compile(r"\b(?:ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{22,})\b")),
    ("Google API Key", re.compile(r"\bAIza[0-9A-Za-z_-]{35}\b")),
    ("Private Key Header", re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----")),
    (
        "Hardcoded Secret Assignment",
        re.compile(
            r"""\b(?:NVIDIA_API_KEY|OPENROUTER_API_KEY|GROQ_API_KEY|SECRET_KEY|API_KEY|AUTH_TOKEN)\b\s*=\s*["']([^"'\s]{12,})["']"""
        ),
    ),
]

PLACEHOLDER_HINTS = ("your-", "example", "placeholder", "dummy", "changeme", "xxx", "test-", "...")


def _is_placeholder(value: str) -> bool:
    low = value.lower()
    return any(hint in low for hint in PLACEHOLDER_HINTS)


def _is_forbidden_path(rel_path: str) -> str | None:
    p = Path(rel_path)
    name = p.name
    if name in FORBIDDEN_FILENAMES:
        return f"Forbidden credential file '{rel_path}' must not be committed."
    if name.startswith(".env.") and name != ".env.example":
        return f"Environment file '{rel_path}' must not be committed (only .env.example is allowed)."
    if p.suffix.lower() in FORBIDDEN_EXTENSIONS:
        return f"Private key/certificate file '{rel_path}' must not be committed."
    return None


def scan_text(rel_path: str, text: str) -> list[str]:
    """Scan file text for secret patterns. Returns list of human-readable findings."""
    findings: list[str] = []
    if Path(rel_path).name == ".env.example":
        return findings

    for line_no, line in enumerate(text.splitlines(), start=1):
        for label, pattern in SECRET_PATTERNS:
            for match in pattern.finditer(line):
                matched_val = match.group(1) if match.lastindex else match.group(0)
                if _is_placeholder(matched_val):
                    continue
                findings.append(
                    f"{rel_path}:{line_no} - Potential {label} detected. Remove secret and load it via .env / environment variables."
                )
    return findings


def check_gitignore(repo_root: Path) -> list[str]:
    gitignore = repo_root / ".gitignore"
    if not gitignore.is_file():
        return [".gitignore is missing. Add .gitignore with '.env' and '.env.*' entries."]
    lines = {line.strip() for line in gitignore.read_text(encoding="utf-8", errors="ignore").splitlines()}
    issues: list[str] = []
    if ".env" not in lines:
        issues.append(".gitignore is missing '.env'. Add '.env' to prevent leaking local secrets.")
    if ".env.*" not in lines:
        issues.append(".gitignore is missing '.env.*'. Add '.env.*' (with '!.env.example').")
    return issues


def _get_git_files(repo_root: Path, staged: bool) -> list[str]:
    cmd = ["git", "diff", "--cached", "--name-only", "--diff-filter=ACM"] if staged else ["git", "ls-files"]
    out = subprocess.check_output(cmd, cwd=repo_root, text=True)
    return [line.strip() for line in out.splitlines() if line.strip()]


def _read_file_content(repo_root: Path, rel_path: str, staged: bool) -> str | None:
    if staged:
        try:
            raw = subprocess.check_output(["git", "show", f":{rel_path}"], cwd=repo_root)
            return raw.decode("utf-8", errors="ignore")
        except subprocess.CalledProcessError:
            return None
    full = repo_root / rel_path
    if not full.is_file():
        return None
    return full.read_bytes().decode("utf-8", errors="ignore")


def run_security_check(repo_root: Path, staged: bool = False) -> list[str]:
    """Run all security checks and return a list of failure messages."""
    issues = check_gitignore(repo_root)
    files = _get_git_files(repo_root, staged=staged)
    for rel_path in files:
        forbidden_reason = _is_forbidden_path(rel_path)
        if forbidden_reason:
            issues.append(forbidden_reason)
            continue
        content = _read_file_content(repo_root, rel_path, staged=staged)
        if content is not None:
            issues.extend(scan_text(rel_path, content))
    return issues


def main() -> int:
    parser = argparse.ArgumentParser(description="Check repository for leaked API keys and credentials.")
    parser.add_argument("--staged", action="store_true", help="Scan only git staged files (for pre-commit).")
    args = parser.parse_args()

    repo_root = Path(__file__).resolve().parent.parent
    issues = run_security_check(repo_root, staged=args.staged)
    if issues:
        print("[FAIL] Security check blocked this operation. Fix the following issues:")
        for item in issues:
            print(f"  - {item}")
        return 1

    scope = "staged files" if args.staged else "tracked repository files"
    print(f"[PASS] Security check passed ({scope} clean, .env protected).")
    return 0


if __name__ == "__main__":
    sys.exit(main())

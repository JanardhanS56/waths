# Contributing to Waths Arena

## 1. Local Setup
1. Fork and clone the repository.
2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Copy `.env.example` to `.env` and add your own API keys:
   ```bash
   cp .env.example .env
   ```

## 2. Enable Security Hooks (Required)
Before making commits, enable the repository git hooks to prevent accidental API key or `.env` leaks:
```bash
git config core.hooksPath .githooks
```
- `pre-commit` runs `python scripts/security_check.py --staged` and blocks commits containing leaked secrets or forbidden files.
- `pre-push` runs `python scripts/security_check.py` and `python -m pytest -q` before pushing.

## 3. Credential Safety Rules
- Never commit `.env`, `.env.*` (except `.env.example`), `*.pem`, `*.key`, `credentials.json`, or hardcoded API keys (`nvapi-`, `sk-or-v1-`, `gsk_`, etc.).
- Always load secrets via `os.getenv(...)` from `.env`.
- Never return raw API key values from backend endpoints.

## 4. Verification Before Opening a PR
Run the full security and test suite locally:
```bash
python scripts/security_check.py
python -m pytest -v
node tests/test_arena_common.mjs
```

## 5. Pull Request Workflow
1. Create a focused branch from `main` (e.g., `fix/...` or `feat/...`).
2. Keep commits small and descriptive.
3. Open a pull request against `main` and ensure the GitHub Actions `Security & Test Suite` workflow passes.

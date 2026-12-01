from pathlib import Path
import server
from scripts.security_check import check_gitignore, run_security_check, scan_text


def test_repo_has_no_leaked_secrets():
    repo_root = Path(__file__).resolve().parent.parent
    issues = run_security_check(repo_root, staged=False)
    assert issues == [], f"Unexpected security issues: {issues}"


def test_gitignore_protects_env(tmp_path):
    assert check_gitignore(tmp_path)  # Missing .gitignore fails
    (tmp_path / ".gitignore").write_text("*.log\n", encoding="utf-8")
    assert len(check_gitignore(tmp_path)) == 2
    (tmp_path / ".gitignore").write_text(".env\n.env.*\n!.env.example\n", encoding="utf-8")
    assert check_gitignore(tmp_path) == []


def test_scan_text_detects_provider_keys():
    fake_nv = "nvapi-" + "A1b2C3d4E5f6G7h8I9j0K1l2"
    fake_or = "sk-or-v1-" + "a1b2c3d4e5f6g7h8i9j0k1l2"
    fake_gq = "gsk_" + "Z9y8X7w6V5u4T3s2R1q0P9o8"
    fake_aws = "AKIA" + "1234567890ABCDEF"

    assert scan_text("app.py", f'KEY = "{fake_nv}"')
    assert scan_text("app.py", f'KEY = "{fake_or}"')
    assert scan_text("app.py", f'KEY = "{fake_gq}"')
    assert scan_text("app.py", f'AWS = "{fake_aws}"')
    assert scan_text("app.py", "-----BEGIN RSA " + "PRIVATE KEY-----")


def test_scan_text_allows_placeholders_and_env_example():
    assert scan_text(".env.example", 'NVIDIA_API_KEY="nvapi-real-looking-placeholder-1234567890"') == []
    assert scan_text("docs.md", 'NVIDIA_API_KEY="your-nvidia-api-key-here"') == []


def test_bot_info_never_exposes_raw_api_keys(monkeypatch):
    secret_nv = "nvapi-" + "SecretKeyValue1234567890"
    secret_or = "sk-or-v1-" + "SecretKeyValue1234567890"
    secret_gq = "gsk_" + "SecretKeyValue1234567890"
    monkeypatch.setattr(server, "NVIDIA_API_KEY", secret_nv)
    monkeypatch.setattr(server, "OPENROUTER_API_KEY", secret_or)
    monkeypatch.setattr(server, "GROQ_API_KEY", secret_gq)

    with server.app.test_client() as client:
        res = client.get("/api/bot-info")
        assert res.status_code == 200
        body = res.get_data(as_text=True)
        assert secret_nv not in body
        assert secret_or not in body
        assert secret_gq not in body

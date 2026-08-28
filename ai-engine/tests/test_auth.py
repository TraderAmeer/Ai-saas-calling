import time
import hmac
import hashlib
import pytest
from fastapi.testclient import TestClient
from src.main import app
from src.config import config

client = TestClient(app)

def create_auth_headers(
    method: str,
    path: str,
    body_bytes: bytes,
    org_id: str = "org_alpha_123",
    agent_id: str = "agent_456",
    agent_version_id: str = "v_789",
    conv_id: str = "conv_101",
    model_version_id: str = "base",
    request_id: str = None,
    timestamp: int = None,
    secret: str = None,
):
    ts = str(timestamp if timestamp is not None else int(time.time()))
    req_id = request_id or f"req_{int(time.time() * 1000)}"
    sec = secret or config.internal_hmac_secret

    body_hash = hashlib.sha256(body_bytes).hexdigest()
    canonical_string = f"{method.upper()}\n{path}\n{ts}\n{req_id}\n{body_hash}"
    sig = hmac.new(sec.encode("utf-8"), canonical_string.encode("utf-8"), hashlib.sha256).hexdigest()

    return {
        "x-vocalis-signature": sig,
        "x-vocalis-timestamp": ts,
        "x-vocalis-request-id": req_id,
        "x-vocalis-org-id": org_id,
        "x-vocalis-agent-id": agent_id,
        "x-vocalis-agent-version-id": agent_version_id,
        "x-vocalis-conversation-session-id": conv_id,
        "x-vocalis-model-version-id": model_version_id,
    }

def test_root_health_is_public():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

def test_chat_completions_requires_auth_headers():
    res = client.post("/v1/chat/completions", json={"model": "vocalis-7b-instruct", "messages": [{"role": "user", "content": "Hi"}]})
    assert res.status_code == 401

def test_chat_completions_rejects_forged_signature():
    body = b'{"model": "vocalis-7b-instruct", "messages": [{"role": "user", "content": "Hi"}]}'
    headers = create_auth_headers("POST", "/v1/chat/completions", body, secret="wrong_secret")
    headers["Content-Type"] = "application/json"

    res = client.post("/v1/chat/completions", content=body, headers=headers)
    assert res.status_code == 401

def test_chat_completions_accepts_valid_signature():
    import json
    payload = {"model": "vocalis-7b-instruct", "messages": [{"role": "user", "content": "What are your hours?"}], "stream": False}
    body = json.dumps(payload).encode("utf-8")
    headers = create_auth_headers("POST", "/v1/chat/completions", body)
    headers["Content-Type"] = "application/json"

    res = client.post("/v1/chat/completions", content=body, headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert "choices" in data
    assert data["choices"][0]["message"]["role"] == "assistant"
    assert "hours" in data["choices"][0]["message"]["content"].lower()

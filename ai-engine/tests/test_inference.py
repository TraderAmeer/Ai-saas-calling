import json
from fastapi.testclient import TestClient
from src.main import app
from tests.test_auth import create_auth_headers

client = TestClient(app)

def test_models_health_endpoint():
    res = client.get("/v1/models/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "healthy"
    assert "models" in data
    assert len(data["models"]) >= 3

def test_streaming_chat_completion():
    payload = {
        "model": "vocalis-3b-fast",
        "messages": [{"role": "user", "content": "Can I book an appointment?"}],
        "stream": True,
    }
    body = json.dumps(payload).encode("utf-8")
    headers = create_auth_headers("POST", "/v1/chat/completions", body)
    headers["Content-Type"] = "application/json"

    res = client.post("/v1/chat/completions", content=body, headers=headers)
    assert res.status_code == 200
    assert "text/event-stream" in res.headers["content-type"]
    assert "data: " in res.text
    assert "[DONE]" in res.text

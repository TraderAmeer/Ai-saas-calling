import json
import time
from fastapi.testclient import TestClient
from src.main import app
from tests.test_auth import create_auth_headers

client = TestClient(app)

def test_async_training_lifecycle_and_checkpoint():
    job_id = f"test_job_{int(time.time() * 1000)}"
    dataset = [
        {"messages": [{"role": "user", "content": "What is the return policy?"}, {"role": "assistant", "content": "You can return items within 30 days."}]},
        {"messages": [{"role": "user", "content": "How do I get a refund?"}, {"role": "assistant", "content": "Refunds are processed to the original payment method."}]},
        {"messages": [{"role": "user", "content": "Do you ship internationally?"}, {"role": "assistant", "content": "Yes, we ship to over 50 countries."}]},
    ]

    payload = {
        "job_id": job_id,
        "base_model_alias": "vocalis-7b-instruct",
        "dataset": dataset,
        "hyperparameters": {"epochs": 2, "learning_rate": 0.0002},
    }
    body = json.dumps(payload).encode("utf-8")
    headers = create_auth_headers("POST", "/v1/training/start", body)
    headers["Content-Type"] = "application/json"

    # Start Training
    start_res = client.post("/v1/training/start", content=body, headers=headers)
    assert start_res.status_code == 200
    assert start_res.json()["success"] is True

    # Poll status until completed (simulation runs in ~300ms) with fresh request ID per poll
    max_wait = 20
    job_data = None
    for i in range(max_wait):
        status_headers = create_auth_headers(
            "GET",
            f"/v1/training/status/{job_id}",
            b"",
            request_id=f"poll_{job_id}_{i}_{int(time.time() * 1000)}",
        )
        status_res = client.get(f"/v1/training/status/{job_id}", headers=status_headers)
        assert status_res.status_code == 200
        job_data = status_res.json()["job"]
        if job_data["status"] == "completed":
            break
        time.sleep(0.1)

    assert job_data is not None
    assert job_data["status"] == "completed"
    assert job_data["progress_percent"] == 100.0
    assert job_data["eval_metrics"] is not None
    assert "validation_loss" in job_data["eval_metrics"]
    assert job_data["checkpoint_manifest"] is not None

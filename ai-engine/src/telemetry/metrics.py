import time
from typing import Dict, Any

class EngineMetrics:
    def __init__(self):
        self.total_requests = 0
        self.active_requests = 0
        self.completed_requests = 0
        self.failed_requests = 0
        self.cancelled_requests = 0
        self.total_prompt_tokens = 0
        self.total_completion_tokens = 0
        self.total_generation_time_ms = 0.0
        self.start_time = time.time()

    def record_request_start(self):
        self.total_requests += 1
        self.active_requests += 1

    def record_request_complete(self, prompt_tokens: int, completion_tokens: int, duration_ms: float):
        self.active_requests = max(0, self.active_requests - 1)
        self.completed_requests += 1
        self.total_prompt_tokens += prompt_tokens
        self.total_completion_tokens += completion_tokens
        self.total_generation_time_ms += duration_ms

    def record_request_cancelled(self):
        self.active_requests = max(0, self.active_requests - 1)
        self.cancelled_requests += 1

    def record_request_failed(self):
        self.active_requests = max(0, self.active_requests - 1)
        self.failed_requests += 1

    def get_summary(self) -> Dict[str, Any]:
        uptime_seconds = time.time() - self.start_time
        avg_tokens_per_sec = (
            (self.total_completion_tokens / (self.total_generation_time_ms / 1000))
            if self.total_generation_time_ms > 0
            else 0.0
        )

        return {
            "uptime_seconds": round(uptime_seconds, 1),
            "total_requests": self.total_requests,
            "active_requests": self.active_requests,
            "completed_requests": self.completed_requests,
            "failed_requests": self.failed_requests,
            "cancelled_requests": self.cancelled_requests,
            "total_prompt_tokens": self.total_prompt_tokens,
            "total_completion_tokens": self.total_completion_tokens,
            "total_tokens": self.total_prompt_tokens + self.total_completion_tokens,
            "avg_tokens_per_sec": round(avg_tokens_per_sec, 2),
        }

engine_metrics = EngineMetrics()

import json
import asyncio
from typing import AsyncGenerator, Dict, Any, Optional

def format_sse_chunk(event_type: str, data: Any) -> str:
    """Formats payload as Server-Sent Event frame."""
    if event_type == "done":
        return "data: [DONE]\n\n"
    payload = {"type": event_type, **data}
    return f"data: {json.dumps(payload)}\n\n"

async def sse_token_stream(
    token_generator: AsyncGenerator[str, None],
    prompt_tokens: int,
    start_time_ms: float,
    check_disconnected_fn=None,
) -> AsyncGenerator[str, None]:
    """
    Yields formatted SSE tokens, periodically checking if client disconnected.
    Yields final usage metrics and [DONE] marker upon completion.
    """
    completion_tokens = 0
    index = 0

    try:
        async for token in token_generator:
            if check_disconnected_fn and await check_disconnected_fn():
                # Client disconnected (AbortController) - halt generation immediately
                break

            completion_tokens += 1
            yield format_sse_chunk("token", {"token": token, "index": index})
            index += 1

        import time
        latency_ms = round((time.time() * 1000) - start_time_ms, 1)

        # Final usage frame
        yield format_sse_chunk("usage", {
            "promptTokens": prompt_tokens,
            "completionTokens": completion_tokens,
            "totalTokens": prompt_tokens + completion_tokens,
            "latencyMs": latency_ms,
        })
        yield format_sse_chunk("done", {})

    except asyncio.CancelledError:
        # Client aborted
        pass

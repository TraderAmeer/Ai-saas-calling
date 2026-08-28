import time
from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, Request, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from ..security.auth import authenticate_internal_request, TenantContext
from ..inference.engine import model_engine
from ..inference.streaming import sse_token_stream
from ..inference.tokenizer import SafeTokenizer
from ..inference.token_budget import apply_token_budget
from ..telemetry.metrics import engine_metrics

router = APIRouter(tags=["Generation"])

class ChatCompletionRequest(BaseModel):
    model: str = Field(..., description="Logical model alias (e.g. vocalis-7b-instruct)")
    messages: List[Dict[str, Any]] = Field(..., description="Array of conversational message objects")
    model_version_id: Optional[str] = Field(None, description="Tenant custom LoRA version ID")
    temperature: float = Field(0.7, ge=0.0, le=2.0)
    max_tokens: int = Field(1024, ge=1, le=8192)
    stream: bool = Field(False, description="Whether to stream response tokens via SSE")
    stop: Optional[List[str]] = Field(None, description="Optional stop sequence strings")

@router.post("/chat/completions")
async def chat_completions(
    request: Request,
    body: ChatCompletionRequest,
    tenant: TenantContext = Depends(authenticate_internal_request),
):
    """
    OpenAI-compatible Chat Completion endpoint supporting both
    streaming SSE and synchronous token output.
    """
    engine_metrics.record_request_start()
    start_time_ms = time.time() * 1000

    tokenizer = model_engine.default_tokenizer
    # Apply context budgeting
    budgeted_messages, prompt_tokens = apply_token_budget(
        messages=body.messages,
        tokenizer=tokenizer,
        max_context_window=8192,
        reserved_output_tokens=body.max_tokens,
    )

    if body.stream:
        # Streaming SSE Response
        token_gen = model_engine.generate_stream(
            logical_alias=body.model,
            messages=budgeted_messages,
            organization_id=tenant.organization_id,
            model_version_id=body.model_version_id,
            temperature=body.temperature,
            max_tokens=body.max_tokens,
            stop=body.stop,
        )

        return StreamingResponse(
            sse_token_stream(
                token_generator=token_gen,
                prompt_tokens=prompt_tokens,
                start_time_ms=start_time_ms,
                check_disconnected_fn=request.is_disconnected,
            ),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "X-Accel-Buffering": "no",
            },
        )

    # Synchronous Non-Streaming Generation
    collected_tokens = []
    async for token in model_engine.generate_stream(
        logical_alias=body.model,
        messages=budgeted_messages,
        organization_id=tenant.organization_id,
        model_version_id=body.model_version_id,
        temperature=body.temperature,
        max_tokens=body.max_tokens,
        stop=body.stop,
    ):
        collected_tokens.append(token)

    completion_text = "".join(collected_tokens).strip()
    completion_tokens = tokenizer.count_tokens(completion_text)
    duration_ms = round((time.time() * 1000) - start_time_ms, 1)

    engine_metrics.record_request_complete(
        prompt_tokens=prompt_tokens,
        completion_tokens=completion_tokens,
        duration_ms=duration_ms,
    )

    return {
        "id": f"chatcmpl_{tenant.request_id}",
        "object": "chat.completion",
        "created": int(time.time()),
        "model": body.model,
        "modelVersion": body.model_version_id or "base",
        "choices": [
            {
                "index": 0,
                "message": {
                    "role": "assistant",
                    "content": completion_text,
                },
                "finish_reason": "stop",
            }
        ],
        "usage": {
            "promptTokens": prompt_tokens,
            "completionTokens": completion_tokens,
            "totalTokens": prompt_tokens + completion_tokens,
            "latencyMs": duration_ms,
        },
    }

@router.post("/generate")
async def direct_generate(
    request: Request,
    body: ChatCompletionRequest,
    tenant: TenantContext = Depends(authenticate_internal_request),
):
    """Direct generation endpoint mapping to chat completions."""
    return await chat_completions(request, body, tenant)

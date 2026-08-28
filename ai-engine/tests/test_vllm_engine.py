import asyncio
from src.inference.vllm_engine import vllm_engine

def test_vllm_engine_streaming_generation():
    async def _test():
        messages = [
            {"role": "user", "content": "What are your clinic hours?"},
        ]

        tokens_received = []
        usage_event = None

        generator = vllm_engine.generate_stream(
            logical_alias="vocalis-3b-fast",
            messages=messages,
            organization_id="org_test",
            model_version_id="base",
            max_tokens=30,
            is_live_call=False,
        )

        async for chunk in generator:
            if chunk.get("type") == "token":
                tokens_received.append(chunk["delta"])
            elif chunk.get("type") == "usage":
                usage_event = chunk

        assert len(tokens_received) > 0
        assert usage_event is not None
        assert "prompt_tokens" in usage_event["usage"]
        assert "completion_tokens" in usage_event["usage"]

    asyncio.run(_test())

def test_vllm_engine_cancellation_propagation():
    async def _test():
        messages = [
            {"role": "user", "content": "Please explain dental implants in deep detail."},
        ]

        cancel_event = asyncio.Event()
        cancel_event.set()  # Already cancelled

        tokens_received = []
        generator = vllm_engine.generate_stream(
            logical_alias="vocalis-3b-fast",
            messages=messages,
            organization_id="org_test",
            max_tokens=50,
            cancel_event=cancel_event,
        )

        async for chunk in generator:
            if chunk.get("type") == "token":
                tokens_received.append(chunk["delta"])

        assert len(tokens_received) == 0

    asyncio.run(_test())

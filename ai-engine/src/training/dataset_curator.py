import json
from pathlib import Path
from typing import List, Dict, Any, Tuple
from ..config import config

class DatasetValidationResult(BaseModel := type("BaseModel", (), {})):
    pass

def validate_and_curate_dataset(
    raw_records: List[Dict[str, Any]],
    organization_id: str,
    eval_split_ratio: float = 0.15,
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]], Dict[str, Any]]:
    """
    Validates conversational training records:
    1. Ensures strict tenant tagging.
    2. Filters malformed or empty dialogue records.
    3. Truncates text exceeding max token boundaries.
    4. Deduplicates identical examples.
    5. Produces deterministic Train / Eval splits.
    """
    if len(raw_records) > config.max_training_examples:
        raise ValueError(f"Dataset exceeds maximum allowed limit of {config.max_training_examples} examples.")

    valid_examples = []
    seen_hashes = set()
    total_tokens_est = 0

    for idx, record in enumerate(raw_records):
        messages = record.get("messages", [])
        if not messages or not isinstance(messages, list):
            continue

        # Must have at least 1 user turn and 1 assistant turn
        has_user = any(m.get("role") == "user" and m.get("content", "").strip() for m in messages)
        has_assistant = any(m.get("role") == "assistant" and m.get("content", "").strip() for m in messages)
        if not has_user or not has_assistant:
            continue

        # Clean messages
        clean_msgs = []
        convo_text = ""
        for m in messages:
            role = m.get("role", "user")
            content = str(m.get("content", "")).strip()[:10000]
            clean_msgs.append({"role": role, "content": content})
            convo_text += f"{role}:{content}\n"

        # Deduplication check
        convo_hash = hash(convo_text)
        if convo_hash in seen_hashes:
            continue
        seen_hashes.add(convo_hash)

        example = {
            "organization_id": organization_id,
            "messages": clean_msgs,
        }
        valid_examples.append(example)
        total_tokens_est += len(convo_text) // 4

    if len(valid_examples) < 2:
        raise ValueError("Dataset must contain at least 2 valid multi-turn conversational examples.")

    # Split Train vs Eval
    eval_count = max(1, int(len(valid_examples) * eval_split_ratio))
    train_data = valid_examples[:-eval_count]
    eval_data = valid_examples[-eval_count:]

    stats = {
        "total_examples": len(valid_examples),
        "train_examples": len(train_data),
        "eval_examples": len(eval_data),
        "estimated_total_tokens": total_tokens_est,
    }

    return train_data, eval_data, stats

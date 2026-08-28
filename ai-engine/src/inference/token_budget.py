from typing import List, Dict, Any, Tuple
from .tokenizer import SafeTokenizer

def apply_token_budget(
    messages: List[Dict[str, Any]],
    tokenizer: SafeTokenizer,
    max_context_window: int = 8192,
    reserved_output_tokens: int = 1024,
) -> Tuple[List[Dict[str, Any]], int]:
    """
    Enforces token budgeting on message history.
    Preserves system prompt (message 0) and prunes oldest user/assistant turns
    if total tokens exceed (max_context_window - reserved_output_tokens).
    """
    available_budget = max_context_window - reserved_output_tokens
    if not messages:
        return [], 0

    system_msg = messages[0] if messages[0].get("role") == "system" else None
    conversation_msgs = messages[1:] if system_msg else messages[:]

    system_tokens = tokenizer.count_tokens(system_msg.get("content", "")) + 4 if system_msg else 0
    running_budget = available_budget - system_tokens

    trimmed_conversation = []
    total_tokens = system_tokens

    # Iterate in reverse to keep newest context
    for msg in reversed(conversation_msgs):
        msg_tokens = tokenizer.count_tokens(msg.get("content", "")) + 4
        if running_budget - msg_tokens >= 0:
            trimmed_conversation.append(msg)
            running_budget -= msg_tokens
            total_tokens += msg_tokens
        else:
            break

    trimmed_conversation.reverse()
    final_messages = ([system_msg] if system_msg else []) + trimmed_conversation
    return final_messages, total_tokens

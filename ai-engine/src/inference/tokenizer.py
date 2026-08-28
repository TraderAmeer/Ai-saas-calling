import os
from typing import List, Dict, Any, Optional
from pathlib import Path

try:
    from transformers import AutoTokenizer
    TRANSFORMERS_AVAILABLE = True
except ImportError:
    TRANSFORMERS_AVAILABLE = False

class SafeTokenizer:
    """
    Tokenizer wrapper with fallback heuristic token counting
    if a local tokenizer artifact is not yet downloaded.
    """
    def __init__(self, model_path: Optional[Path] = None):
        self.tokenizer = None
        if TRANSFORMERS_AVAILABLE and model_path and model_path.exists():
            try:
                self.tokenizer = AutoTokenizer.from_pretrained(
                    str(model_path),
                    local_files_only=True,
                    trust_remote_code=False,
                )
            except Exception:
                self.tokenizer = None

    def count_tokens(self, text: str) -> int:
        if not text:
            return 0
        if self.tokenizer:
            try:
                return len(self.tokenizer.encode(text, add_special_tokens=False))
            except Exception:
                pass
        # Robust heuristic estimation: ~4 chars per token for English/Code
        return max(1, len(text) // 4)

    def count_messages_tokens(self, messages: List[Dict[str, Any]]) -> int:
        total = 0
        for msg in messages:
            total += self.count_tokens(msg.get("content", ""))
            total += 4  # Format overhead per message (<|im_start|>role\ncontent<|im_end|>)
        return total + 2

    def format_chat_prompt(self, messages: List[Dict[str, Any]]) -> str:
        """Formats messages according to ChatML format."""
        formatted = ""
        for msg in messages:
            role = msg.get("role", "user")
            content = msg.get("content", "")
            formatted += f"<|im_start|>{role}\n{content}<|im_end|>\n"
        formatted += "<|im_start|>assistant\n"
        return formatted

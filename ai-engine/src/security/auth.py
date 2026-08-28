import hmac
import hashlib
import time
from typing import Optional, Dict, Any, Set
from collections import OrderedDict
from fastapi import Request, HTTPException, Header, Depends
from pydantic import BaseModel, Field
from ..config import config

class TenantContext(BaseModel):
    organization_id: str = Field(..., description="Organization tenant ID")
    agent_id: Optional[str] = Field(None, description="Agent ID")
    agent_version_id: Optional[str] = Field(None, description="AgentVersion ID")
    conversation_session_id: Optional[str] = Field(None, description="Conversation session ID")
    model_version_id: Optional[str] = Field(None, description="Custom LoRA model version ID")
    request_id: str = Field(..., description="Unique request correlation ID")
    timestamp: int = Field(..., description="Request timestamp (epoch seconds)")

class ReplayCache:
    """Bounded LRU cache for replay detection of request IDs within the valid time window."""
    def __init__(self, max_size: int = 10000):
        self.max_size = max_size
        self._cache: OrderedDict[str, float] = OrderedDict()

    def is_replayed(self, request_id: str, current_time: float) -> bool:
        # Purge stale IDs older than max age
        cutoff = current_time - config.max_request_age_seconds
        while self._cache and next(iter(self._cache.values())) < cutoff:
            self._cache.popitem(last=False)

        if request_id in self._cache:
            return True

        self._cache[request_id] = current_time
        if len(self._cache) > self.max_size:
            self._cache.popitem(last=False)
        return False

replay_cache = ReplayCache()

def verify_hmac_signature(
    secret: str,
    method: str,
    path: str,
    timestamp: str,
    request_id: str,
    body_bytes: bytes,
    provided_signature: str,
) -> bool:
    """Computes HMAC-SHA256 signature and performs constant-time comparison."""
    body_hash = hashlib.sha256(body_bytes).hexdigest()
    canonical_string = f"{method.upper()}\n{path}\n{timestamp}\n{request_id}\n{body_hash}"
    expected_signature = hmac.new(
        secret.encode("utf-8"),
        canonical_string.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()

    return hmac.compare_digest(expected_signature, provided_signature)

async def authenticate_internal_request(request: Request) -> TenantContext:
    """
    FastAPI dependency that enforces:
    1. Presence of required internal security headers.
    2. Timestamp freshness.
    3. Replay protection.
    4. Valid HMAC signature.
    5. Well-formed tenant metadata.
    """
    signature = request.headers.get("x-vocalis-signature")
    timestamp_str = request.headers.get("x-vocalis-timestamp")
    request_id = request.headers.get("x-vocalis-request-id")
    org_id = request.headers.get("x-vocalis-org-id")
    agent_id = request.headers.get("x-vocalis-agent-id")
    agent_version_id = request.headers.get("x-vocalis-agent-version-id")
    conv_session_id = request.headers.get("x-vocalis-conversation-session-id")
    model_version_id = request.headers.get("x-vocalis-model-version-id")

    if not signature or not timestamp_str or not request_id or not org_id:
        raise HTTPException(
            status_code=401,
            detail={
                "code": "MISSING_SECURITY_HEADERS",
                "message": "Missing required internal authentication headers (signature, timestamp, request-id, org-id).",
            },
        )

    try:
        timestamp = int(timestamp_str)
    except ValueError:
        raise HTTPException(
            status_code=401,
            detail={"code": "INVALID_TIMESTAMP", "message": "Timestamp header must be a valid integer."},
        )

    now = int(time.time())
    if abs(now - timestamp) > config.max_request_age_seconds:
        raise HTTPException(
            status_code=401,
            detail={
                "code": "EXPIRED_REQUEST",
                "message": f"Request timestamp expired (delta {abs(now - timestamp)}s > {config.max_request_age_seconds}s).",
            },
        )

    # Check for replay
    if replay_cache.is_replayed(request_id, float(now)):
        raise HTTPException(
            status_code=401,
            detail={"code": "REPLAYED_REQUEST", "message": "Duplicate request ID detected."},
        )

    # Read body for signature verification
    body = await request.body()
    is_valid = verify_hmac_signature(
        secret=config.internal_hmac_secret,
        method=request.method,
        path=request.url.path,
        timestamp=timestamp_str,
        request_id=request_id,
        body_bytes=body,
        provided_signature=signature,
    )

    if not is_valid:
        raise HTTPException(
            status_code=401,
            detail={"code": "INVALID_HMAC_SIGNATURE", "message": "HMAC signature verification failed."},
        )

    return TenantContext(
        organization_id=org_id,
        agent_id=agent_id,
        agent_version_id=agent_version_id,
        conversation_session_id=conv_session_id,
        model_version_id=model_version_id,
        request_id=request_id,
        timestamp=timestamp,
    )

def validate_lora_tenant_ownership(adapter_path_or_org: str, requested_org_id: str) -> bool:
    """Verifies that a LoRA adapter belongs strictly to the requesting tenant."""
    if not adapter_path_or_org or adapter_path_or_org == "base":
        return True
    return requested_org_id in adapter_path_or_org

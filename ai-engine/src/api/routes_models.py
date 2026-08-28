from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from ..security.auth import authenticate_internal_request, TenantContext
from ..inference.engine import model_engine
from ..registry.deployment_map import DEPLOYMENT_REGISTRY
from ..telemetry.gpu import get_hardware_telemetry
from ..telemetry.metrics import engine_metrics

router = APIRouter(prefix="/models", tags=["Models"])

class LoadModelRequest(BaseModel):
    logical_alias: str = Field(..., description="Logical model alias to load")

@router.get("/health")
async def get_models_health():
    """
    Public health check probe inspecting deployment targets and engine availability.
    Does not expose sensitive weights or tenant data.
    """
    models_status = []
    for alias in DEPLOYMENT_REGISTRY.keys():
        status = model_engine.get_model_status(alias)
        models_status.append(status)

    telemetry = get_hardware_telemetry()
    return {
        "status": "healthy",
        "service": "vocalis-ai-engine",
        "models": models_status,
        "telemetry": telemetry,
        "metrics": engine_metrics.get_summary(),
    }

@router.get("/telemetry")
async def get_telemetry(tenant: TenantContext = Depends(authenticate_internal_request)):
    """Authenticated endpoint returning detailed GPU VRAM and request metrics."""
    return {
        "hardware": get_hardware_telemetry(),
        "metrics": engine_metrics.get_summary(),
    }

@router.post("/load")
async def load_model_endpoint(
    body: LoadModelRequest,
    tenant: TenantContext = Depends(authenticate_internal_request),
):
    """Explicitly loads a model into memory."""
    instance = await model_engine.load_model(body.logical_alias, force_reload=True)
    return {
        "success": True,
        "logical_alias": body.logical_alias,
        "is_real_weights": instance.is_real_weights,
        "status": model_engine.get_model_status(body.logical_alias),
    }

@router.post("/unload")
async def unload_model_endpoint(
    body: LoadModelRequest,
    tenant: TenantContext = Depends(authenticate_internal_request),
):
    """Explicitly unloads a model from memory to free VRAM."""
    success = await model_engine.unload_model(body.logical_alias)
    return {"success": success, "logical_alias": body.logical_alias}

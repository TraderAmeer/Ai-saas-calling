from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from ..security.auth import authenticate_internal_request, TenantContext
from ..training.worker import training_worker

router = APIRouter(prefix="/training", tags=["Training"])

class StartTrainingRequest(BaseModel):
    job_id: str = Field(..., description="Unique training job ID")
    base_model_alias: str = Field("vocalis-7b-instruct", description="Base model to attach LoRA to")
    dataset: List[Dict[str, Any]] = Field(..., description="Array of conversational dialogue examples")
    hyperparameters: Dict[str, Any] = Field(
        default_factory=lambda: {
            "epochs": 3,
            "learning_rate": 2e-4,
            "lora_r": 16,
            "lora_alpha": 32,
            "lora_dropout": 0.05,
            "batch_size": 4,
        }
    )

@router.post("/start")
async def start_training(
    body: StartTrainingRequest,
    tenant: TenantContext = Depends(authenticate_internal_request),
):
    """Dispatches an asynchronous background fine-tuning job."""
    try:
        job = training_worker.start_training_job(
            job_id=body.job_id,
            organization_id=tenant.organization_id,
            base_model_alias=body.base_model_alias,
            dataset_records=body.dataset,
            hyperparameters=body.hyperparameters,
        )
        return {"success": True, "job": job.model_dump()}
    except Exception as e:
        raise HTTPException(status_code=400, detail={"code": "TRAINING_ERROR", "message": str(e)})

@router.get("/status/{job_id}")
async def get_training_status(
    job_id: str,
    tenant: TenantContext = Depends(authenticate_internal_request),
):
    """Polls the status of an ongoing or completed fine-tuning job."""
    job = training_worker.get_job_status(job_id)
    if not job:
        raise HTTPException(status_code=404, detail={"code": "JOB_NOT_FOUND", "message": f"Training job {job_id} not found."})

    # Tenant Isolation: ensure job belongs to requester
    if job.organization_id != tenant.organization_id:
        raise HTTPException(status_code=404, detail={"code": "JOB_NOT_FOUND", "message": "Job not found or access unauthorized."})

    return {"success": True, "job": job.model_dump()}

@router.post("/cancel/{job_id}")
async def cancel_training(
    job_id: str,
    tenant: TenantContext = Depends(authenticate_internal_request),
):
    """Cancels a currently active training job."""
    job = training_worker.get_job_status(job_id)
    if not job or job.organization_id != tenant.organization_id:
        raise HTTPException(status_code=404, detail={"code": "JOB_NOT_FOUND", "message": "Job not found."})

    cancelled = training_worker.cancel_job(job_id)
    return {"success": cancelled, "job_id": job_id, "status": "cancelled"}

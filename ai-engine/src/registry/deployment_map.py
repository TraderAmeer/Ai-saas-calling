from typing import Dict, Any, Optional
from pydantic import BaseModel, ConfigDict
from pathlib import Path
from ..config import config
from .manifest import verify_model_artifact_integrity

class DeploymentResolutionError(Exception):
    def __init__(self, message: str, code: str = "DEPLOYMENT_RESOLUTION_ERROR"):
        super().__init__(message)
        self.code = code
        self.message = message

class LogicalDeployment(BaseModel):
    model_config = ConfigDict(arbitrary_types_allowed=True)

    logical_alias: str
    tier: str  # 'primary', 'fast', 'edge'
    base_model_family: str  # 'Qwen', 'Llama', 'Mistral'
    default_base_model_id: str
    artifact_subpath: str
    context_window: int
    recommended_quantization: str
    min_vram_gb: float
    description: str

DEPLOYMENT_REGISTRY: Dict[str, LogicalDeployment] = {
    "vocalis-7b-instruct": LogicalDeployment(
        logical_alias="vocalis-7b-instruct",
        tier="primary",
        base_model_family="Qwen-2.5",
        default_base_model_id="Qwen/Qwen2.5-7B-Instruct",
        artifact_subpath="vocalis-7b",
        context_window=8192,
        recommended_quantization="awq-4bit",
        min_vram_gb=14.0,
        description="High-accuracy conversational voice agent intelligence tier for complex multi-turn reasoning and tool calls.",
    ),
    "vocalis-3b-fast": LogicalDeployment(
        logical_alias="vocalis-3b-fast",
        tier="fast",
        base_model_family="Llama-3.2",
        default_base_model_id="meta-llama/Llama-3.2-3B-Instruct",
        artifact_subpath="vocalis-3b",
        context_window=8192,
        recommended_quantization="awq-4bit",
        min_vram_gb=6.5,
        description="Ultra-low latency voice calling tier optimized for rapid turn responses (<150ms TTFT).",
    ),
    "vocalis-1.5b-edge": LogicalDeployment(
        logical_alias="vocalis-1.5b-edge",
        tier="edge",
        base_model_family="Qwen-2.5",
        default_base_model_id="Qwen/Qwen2.5-1.5B-Instruct",
        artifact_subpath="vocalis-1.5b",
        context_window=4096,
        recommended_quantization="fp16",
        min_vram_gb=3.5,
        description="Lightweight high-efficiency fallback tier for instant emergency handling and resource conservation.",
    ),
}

# Fallback sequence in order of capacity/latency
FALLBACK_SEQUENCE = [
    "vocalis-7b-instruct",
    "vocalis-3b-fast",
    "vocalis-1.5b-edge",
]

class ResolvedModelTarget(BaseModel):
    model_config = ConfigDict(arbitrary_types_allowed=True)

    logical_alias: str
    deployment: LogicalDeployment
    base_model_dir: Path
    lora_adapter_dir: Optional[Path] = None
    is_custom_lora: bool = False
    context_window: int
    quantization: str
    manifest_verified: bool = False
    manifest_checksum: Optional[str] = None

def resolve_deployment_target(
    logical_alias: str,
    organization_id: str,
    model_version_id: Optional[str] = None,
    enforce_hot_path: bool = False,
    is_production: bool = False,
) -> ResolvedModelTarget:
    """
    Resolves a logical model alias and optional tenant LoRA modelVersionId into
    concrete verified directory paths on disk.

    Enforces:
    1. Tenant isolation for LoRA adapter paths
    2. Hot-path zero-download guarantee (rejects live network fetches during calls)
    3. SHA256 integrity verification
    """
    alias = logical_alias if logical_alias in DEPLOYMENT_REGISTRY else "vocalis-7b-instruct"
    deployment = DEPLOYMENT_REGISTRY[alias]

    base_dir = config.models_dir / deployment.artifact_subpath
    lora_dir: Optional[Path] = None
    is_custom = False
    manifest_verified = False
    manifest_checksum = None

    # Check local base artifact
    if base_dir.exists():
        integrity_ok, reason, manifest = verify_model_artifact_integrity(base_dir)
        manifest_verified = integrity_ok
        if manifest:
            manifest_checksum = manifest.files[0].sha256 if manifest.files else None
    elif enforce_hot_path or is_production:
        raise DeploymentResolutionError(
            f"Base model '{alias}' artifact is missing from local host cache at {base_dir}. Hot-path downloads are strictly prohibited during live voice calls.",
            code="HOT_PATH_DOWNLOAD_PROHIBITED",
        )

    # Resolve tenant LoRA adapter if specified
    if model_version_id and model_version_id != "base":
        candidate_lora = config.lora_dir / organization_id / model_version_id
        if candidate_lora.exists():
            lora_dir = candidate_lora
            is_custom = True
        elif enforce_hot_path or is_production:
            raise DeploymentResolutionError(
                f"Tenant LoRA adapter '{model_version_id}' for organization '{organization_id}' is not installed in local host cache at {candidate_lora}. Live downloading during a call is prohibited.",
                code="ADAPTER_NOT_RESIDENT",
            )

    return ResolvedModelTarget(
        logical_alias=alias,
        deployment=deployment,
        base_model_dir=base_dir,
        lora_adapter_dir=lora_dir,
        is_custom_lora=is_custom,
        context_window=deployment.context_window,
        quantization=deployment.recommended_quantization,
        manifest_verified=manifest_verified,
        manifest_checksum=manifest_checksum,
    )

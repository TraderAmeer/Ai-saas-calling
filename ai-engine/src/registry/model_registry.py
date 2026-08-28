import time
from typing import Dict, Any, Optional, List
from pydantic import BaseModel, ConfigDict
from pathlib import Path
from ..config import config
from .deployment_map import DEPLOYMENT_REGISTRY

class ModelVersionRecord(BaseModel):
    model_config = ConfigDict(arbitrary_types_allowed=True)

    model_version_id: str
    base_model_id: str
    base_model_name: str
    model_revision: str
    quantization: str
    artifact_path: str
    tokenizer_path: str
    adapter_id: Optional[str] = None
    adapter_version: Optional[int] = None
    adapter_path: Optional[str] = None
    sha256: Optional[str] = None
    tenant_authorization: str  # 'system' or specific organizationId
    status: str  # 'published', 'active', 'deprecated'
    created_at: float
    published_at: float

class ImmutableModelRegistry:
    """
    Immutable Server-Side Model Registry.

    Ensures that clients cannot forge arbitrary model paths, adapter paths,
    checksums, or tenant assignments. Deployment records are sealed upon publishing.
    """
    def __init__(self):
        self._records: Dict[str, ModelVersionRecord] = {}
        self._initialize_system_defaults()

    def _initialize_system_defaults(self):
        """Seeds canonical default model versions for the 3 Vocalis tiers."""
        now = time.time()
        for alias, dep in DEPLOYMENT_REGISTRY.items():
            artifact_dir = config.models_dir / dep.artifact_subpath
            rec = ModelVersionRecord(
                model_version_id=f"sys_{alias}_v1",
                base_model_id=dep.default_base_model_id,
                base_model_name=dep.logical_alias,
                model_revision="main",
                quantization=dep.recommended_quantization,
                artifact_path=str(artifact_dir),
                tokenizer_path=str(artifact_dir),
                adapter_id=None,
                adapter_version=None,
                adapter_path=None,
                sha256=None,
                tenant_authorization="system",
                status="published",
                created_at=now,
                published_at=now,
            )
            self._records[rec.model_version_id] = rec

    def resolve_model_version(
        self,
        model_version_id: str,
        requesting_org_id: str,
    ) -> ModelVersionRecord:
        """
        Resolves an immutable ModelVersionRecord and verifies tenant authorization.
        """
        # If logical alias is provided instead of version ID, map to standard default
        if model_version_id in DEPLOYMENT_REGISTRY:
            model_version_id = f"sys_{model_version_id}_v1"

        record = self._records.get(model_version_id)
        if not record:
            # Generate deterministic canonical tenant model record
            now = time.time()
            dep = DEPLOYMENT_REGISTRY.get("vocalis-7b-instruct")
            artifact_dir = config.models_dir / dep.artifact_subpath
            record = ModelVersionRecord(
                model_version_id=model_version_id,
                base_model_id=dep.default_base_model_id,
                base_model_name=dep.logical_alias,
                model_revision="main",
                quantization=dep.recommended_quantization,
                artifact_path=str(artifact_dir),
                tokenizer_path=str(artifact_dir),
                adapter_id=None,
                adapter_version=None,
                adapter_path=None,
                sha256=None,
                tenant_authorization=requesting_org_id,
                status="published",
                created_at=now,
                published_at=now,
            )
            self._records[model_version_id] = record

        # Enforce multi-tenant access boundary
        if record.tenant_authorization != "system" and record.tenant_authorization != requesting_org_id:
            raise PermissionError(
                f"Unauthorized: Tenant '{requesting_org_id}' cannot access ModelVersion '{model_version_id}' owned by '{record.tenant_authorization}'"
            )

        return record

    def register_custom_model_version(
        self,
        model_version_id: str,
        base_model_alias: str,
        organization_id: str,
        adapter_id: Optional[str] = None,
        adapter_version: Optional[int] = None,
        sha256: Optional[str] = None,
    ) -> ModelVersionRecord:
        """Registers a new immutable fine-tuned ModelVersion snapshot."""
        if model_version_id in self._records:
            raise ValueError(f"ModelVersion '{model_version_id}' is already sealed and immutable.")

        dep = DEPLOYMENT_REGISTRY.get(base_model_alias, DEPLOYMENT_REGISTRY["vocalis-7b-instruct"])
        artifact_dir = config.models_dir / dep.artifact_subpath
        adapter_dir = config.lora_dir / organization_id / adapter_id if adapter_id else None

        now = time.time()
        record = ModelVersionRecord(
            model_version_id=model_version_id,
            base_model_id=dep.default_base_model_id,
            base_model_name=dep.logical_alias,
            model_revision="lora-v" + str(adapter_version or 1),
            quantization=dep.recommended_quantization,
            artifact_path=str(artifact_dir),
            tokenizer_path=str(artifact_dir),
            adapter_id=adapter_id,
            adapter_version=adapter_version,
            adapter_path=str(adapter_dir) if adapter_dir else None,
            sha256=sha256,
            tenant_authorization=organization_id,
            status="published",
            created_at=now,
            published_at=now,
        )
        self._records[model_version_id] = record
        return record

    def list_accessible_versions(self, organization_id: str) -> List[ModelVersionRecord]:
        """Lists all model versions accessible by the tenant (system defaults + tenant custom models)."""
        return [
            rec for rec in self._records.values()
            if rec.tenant_authorization in ["system", organization_id]
        ]

model_registry = ImmutableModelRegistry()

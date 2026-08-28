import json
from pathlib import Path
from typing import Dict, Any
from ..config import config
from ..registry.manifest import generate_manifest_for_directory, ModelManifest

def save_lora_checkpoint(
    organization_id: str,
    job_id: str,
    base_model_alias: str,
    adapter_model: Any,
    tokenizer: Any,
    hyperparameters: Dict[str, Any],
    eval_metrics: Dict[str, Any],
) -> tuple[Path, ModelManifest]:
    """
    Saves fine-tuned LoRA adapter weights into the tenant-isolated directory,
    creates adapter configuration, and generates a SHA256 integrity manifest.
    """
    tenant_lora_dir = config.lora_dir / organization_id / job_id
    tenant_lora_dir.mkdir(parents=True, exist_ok=True)

    if adapter_model is None or not hasattr(adapter_model, "save_pretrained"):
        raise ValueError("A trained PEFT adapter model is required to save a LoRA checkpoint.")

    # PEFT writes real adapter_model.safetensors and adapter_config.json.
    adapter_model.save_pretrained(str(tenant_lora_dir), safe_serialization=True)
    if tokenizer is not None and hasattr(tokenizer, "save_pretrained"):
        tokenizer.save_pretrained(str(tenant_lora_dir))

    with open(tenant_lora_dir / "training_metadata.json", "w", encoding="utf-8") as f:
        json.dump({
            "organization_id": organization_id,
            "job_id": job_id,
            "base_model_alias": base_model_alias,
            "hyperparameters": hyperparameters,
            "eval_metrics": eval_metrics,
        }, f, indent=2)

    # Generate verified SHA256 manifest
    manifest = generate_manifest_for_directory(
        model_dir=tenant_lora_dir,
        model_id=f"{organization_id}_{job_id}",
        logical_alias=base_model_alias,
        architecture="LoRA-Adapter",
        version=job_id,
        context_window=hyperparameters.get("max_seq_length", 4096),
        metadata=eval_metrics,
    )

    return tenant_lora_dir, manifest

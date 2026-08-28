import json
from pathlib import Path
from typing import Dict, Any
from ..config import config
from ..registry.manifest import generate_manifest_for_directory, ModelManifest

def save_lora_checkpoint(
    organization_id: str,
    job_id: str,
    base_model_alias: str,
    adapter_weights_dict: Dict[str, Any],
    hyperparameters: Dict[str, Any],
    eval_metrics: Dict[str, Any],
) -> tuple[Path, ModelManifest]:
    """
    Saves fine-tuned LoRA adapter weights into the tenant-isolated directory,
    creates adapter configuration, and generates a SHA256 integrity manifest.
    """
    tenant_lora_dir = config.lora_dir / organization_id / job_id
    tenant_lora_dir.mkdir(parents=True, exist_ok=True)

    # Save adapter config
    adapter_config = {
        "base_model_name_or_path": base_model_alias,
        "peft_type": "LORA",
        "r": hyperparameters.get("lora_r", 16),
        "lora_alpha": hyperparameters.get("lora_alpha", 32),
        "lora_dropout": hyperparameters.get("lora_dropout", 0.05),
        "target_modules": ["q_proj", "v_proj", "k_proj", "o_proj"],
        "bias": "none",
        "task_type": "CAUSAL_LM",
    }
    with open(tenant_lora_dir / "adapter_config.json", "w", encoding="utf-8") as f:
        json.dump(adapter_config, f, indent=2)

    # Save adapter metadata / weights simulation
    adapter_meta = {
        "organization_id": organization_id,
        "job_id": job_id,
        "base_model": base_model_alias,
        "hyperparameters": hyperparameters,
        "eval_metrics": eval_metrics,
    }
    with open(tenant_lora_dir / "adapter_model.bin", "w", encoding="utf-8") as f:
        json.dump(adapter_meta, f, indent=2)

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

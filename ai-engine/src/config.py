import os
from pathlib import Path
from pydantic import BaseModel, ConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent

class EngineConfig(BaseModel):
    model_config = ConfigDict(arbitrary_types_allowed=True)

    # Service Network Settings
    host: str = os.getenv("AI_ENGINE_HOST", "0.0.0.0")
    port: int = int(os.getenv("AI_ENGINE_PORT", "8000"))
    environment: str = os.getenv("AI_ENGINE_ENV", "development")

    # Internal Authentication Secret (Shared with Node.js backend)
    internal_hmac_secret: str = os.getenv("AI_ENGINE_HMAC_SECRET", "vocalis_internal_secure_hmac_secret_key_2026")
    max_request_age_seconds: int = int(os.getenv("AI_ENGINE_MAX_REQ_AGE", "300"))  # 5 min freshness

    # Storage Paths
    artifacts_dir: Path = Path(os.getenv("AI_ENGINE_ARTIFACTS_DIR", str(BASE_DIR / "artifacts")))
    models_dir: Path = Path(os.getenv("AI_ENGINE_MODELS_DIR", str(BASE_DIR / "artifacts" / "models")))
    lora_dir: Path = Path(os.getenv("AI_ENGINE_LORA_DIR", str(BASE_DIR / "artifacts" / "lora_adapters")))
    datasets_dir: Path = Path(os.getenv("AI_ENGINE_DATASETS_DIR", str(BASE_DIR / "artifacts" / "datasets")))
    checkpoints_dir: Path = Path(os.getenv("AI_ENGINE_CHECKPOINTS_DIR", str(BASE_DIR / "artifacts" / "checkpoints")))
    hf_cache_dir: Path = Path(os.getenv("HF_HOME", str(BASE_DIR / "artifacts" / "hf_cache")))
    allow_model_download: bool = os.getenv("AI_ENGINE_ALLOW_MODEL_DOWNLOAD", "true").lower() == "true"

    # Hardware & VRAM configuration
    device_preference: str = os.getenv("AI_ENGINE_DEVICE", "auto")  # 'auto', 'cuda', 'mps', 'cpu'
    max_gpu_memory_fraction: float = float(os.getenv("AI_ENGINE_MAX_GPU_MEM", "0.85"))
    quantization_default: str = os.getenv("AI_ENGINE_QUANTIZATION", "fp16")  # 'fp16', 'int8', 'int4', 'fp32'
    max_concurrent_requests: int = int(os.getenv("AI_ENGINE_MAX_CONCURRENT", "32"))
    default_context_window: int = int(os.getenv("AI_ENGINE_DEFAULT_CONTEXT", "8192"))

    # Training defaults
    max_training_examples: int = 50000
    max_token_length: int = 4096
    training_max_steps: int = int(os.getenv("AI_ENGINE_TRAINING_MAX_STEPS", "0"))

config = EngineConfig()

# Ensure required directories exist
for directory in [config.artifacts_dir, config.models_dir, config.lora_dir, config.datasets_dir, config.checkpoints_dir, config.hf_cache_dir]:
    directory.mkdir(parents=True, exist_ok=True)

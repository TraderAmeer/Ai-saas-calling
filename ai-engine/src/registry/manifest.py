import os
import json
import hashlib
from pathlib import Path
from typing import Dict, Any, Optional, List
from pydantic import BaseModel, Field

class ModelFileManifest(BaseModel):
    filename: str
    size_bytes: int
    sha256: str

class ModelManifest(BaseModel):
    model_id: str
    logical_alias: str
    architecture: str
    version: str
    created_at: str
    context_window: int = 8192
    quantization: str = "fp16"
    files: List[ModelFileManifest]
    total_size_bytes: int
    metadata: Dict[str, Any] = Field(default_factory=dict)

def compute_file_sha256(filepath: Path, chunk_size: int = 1024 * 1024 * 4) -> str:
    """Computes streaming SHA256 checksum for a file."""
    hasher = hashlib.sha256()
    with open(filepath, "rb") as f:
        while chunk := f.read(chunk_size):
            hasher.update(chunk)
    return hasher.hexdigest()

def verify_model_artifact_integrity(model_dir: Path) -> tuple[bool, str, Optional[ModelManifest]]:
    """
    Verifies that a model directory contains a valid manifest.json and that
    all files match their expected SHA256 checksums.
    """
    manifest_path = model_dir / "manifest.json"
    if not manifest_path.exists():
        return False, f"Manifest file missing at {manifest_path}", None

    try:
        with open(manifest_path, "r", encoding="utf-8") as f:
            data = json.load(f)
        manifest = ModelManifest(**data)
    except Exception as e:
        return False, f"Failed to parse model manifest: {str(e)}", None

    # Verify each listed file
    for file_info in manifest.files:
        target_file = model_dir / file_info.filename
        if not target_file.exists():
            return False, f"Required model file missing: {file_info.filename}", manifest

        actual_size = target_file.stat().st_size
        if actual_size != file_info.size_bytes:
            return (
                False,
                f"Size mismatch for {file_info.filename}: expected {file_info.size_bytes} bytes, found {actual_size} bytes",
                manifest,
            )

        actual_sha256 = compute_file_sha256(target_file)
        if actual_sha256 != file_info.sha256:
            return (
                False,
                f"SHA256 checksum mismatch for {file_info.filename}: expected {file_info.sha256}, calculated {actual_sha256}",
                manifest,
            )

    return True, "Integrity verified", manifest

def generate_manifest_for_directory(
    model_dir: Path,
    model_id: str,
    logical_alias: str,
    architecture: str,
    version: str,
    context_window: int = 8192,
    quantization: str = "fp16",
    metadata: Optional[Dict[str, Any]] = None,
) -> ModelManifest:
    """Helper to generate and save a verified manifest for a local model artifact or LoRA checkpoint."""
    files = []
    total_size = 0

    for item in model_dir.iterdir():
        if item.is_file() and item.name != "manifest.json":
            size = item.stat().st_size
            sha256_hash = compute_file_sha256(item)
            files.append(ModelFileManifest(filename=item.name, size_bytes=size, sha256=sha256_hash))
            total_size += size

    from datetime import datetime, timezone
    manifest = ModelManifest(
        model_id=model_id,
        logical_alias=logical_alias,
        architecture=architecture,
        version=version,
        created_at=datetime.now(timezone.utc).isoformat(),
        context_window=context_window,
        quantization=quantization,
        files=files,
        total_size_bytes=total_size,
        metadata=metadata or {},
    )

    with open(model_dir / "manifest.json", "w", encoding="utf-8") as f:
        json.dump(manifest.model_dump(), f, indent=2)

    return manifest

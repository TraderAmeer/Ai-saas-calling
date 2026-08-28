import json
import pytest
from pathlib import Path
from src.registry.manifest import generate_manifest_for_directory, verify_model_artifact_integrity

def test_manifest_generation_and_integrity_verification(tmp_path: Path):
    # Create sample model weight files
    weights_file = tmp_path / "model.safetensors"
    weights_file.write_bytes(b"Simulated-Safetensors-Model-Weights-Bytes-12345")

    config_file = tmp_path / "config.json"
    config_file.write_text('{"model_type": "qwen2", "vocab_size": 151936}')

    # Generate Manifest
    manifest = generate_manifest_for_directory(
        model_dir=tmp_path,
        model_id="test_model_v1",
        logical_alias="vocalis-7b-instruct",
        architecture="Qwen2ForCausalLM",
        version="1.0.0",
    )

    assert manifest.total_size_bytes > 0
    assert len(manifest.files) == 2

    # Verify integrity
    is_valid, reason, parsed_manifest = verify_model_artifact_integrity(tmp_path)
    assert is_valid is True
    assert reason == "Integrity verified"
    assert parsed_manifest is not None

    # Test tampering detection (modified byte)
    weights_file.write_bytes(b"TAMPERED-BYTES")
    is_valid_after_tamper, tamper_reason, _ = verify_model_artifact_integrity(tmp_path)
    assert is_valid_after_tamper is False
    assert "checksum mismatch" in tamper_reason.lower() or "size mismatch" in tamper_reason.lower()

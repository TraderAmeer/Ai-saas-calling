import pytest
from pathlib import Path
from src.registry.deployment_map import resolve_deployment_target, DeploymentResolutionError

def test_resolve_deployment_target_standard():
    target = resolve_deployment_target("vocalis-7b-instruct", organization_id="org_alpha")
    assert target.logical_alias == "vocalis-7b-instruct"
    assert target.deployment.tier == "primary"
    assert target.deployment.base_model_family == "Qwen-2.5"
    assert target.context_window == 8192

def test_resolve_deployment_target_fast_tier():
    target = resolve_deployment_target("vocalis-3b-fast", organization_id="org_beta")
    assert target.logical_alias == "vocalis-3b-fast"
    assert target.deployment.tier == "fast"
    assert target.deployment.base_model_family == "Llama-3.2"

def test_zero_download_hot_path_rejection():
    # If enforce_hot_path is True and base model does not exist in local cache, it MUST raise DeploymentResolutionError
    with pytest.raises(DeploymentResolutionError) as excinfo:
        resolve_deployment_target(
            "vocalis-7b-instruct",
            organization_id="org_gamma",
            enforce_hot_path=True,
        )
    assert excinfo.value.code == "HOT_PATH_DOWNLOAD_PROHIBITED"
    assert "Hot-path downloads are strictly prohibited" in str(excinfo.value)

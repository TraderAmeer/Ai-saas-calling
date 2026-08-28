import json
from fastapi import APIRouter, Depends, HTTPException, Query, Body
from typing import Dict, Any, Optional
from ..security.auth import authenticate_internal_request, TenantContext
from ..benchmark.harness import benchmark_harness, BenchmarkScenarioConfig, BenchmarkReport
from ..config import config

router = APIRouter(prefix="/benchmark", tags=["Benchmark & Capacity Certification"])

@router.post("/run", response_model=BenchmarkReport)
async def run_benchmark(
    payload: Dict[str, Any] = Body(default={}),
    auth_ctx: TenantContext = Depends(authenticate_internal_request),
):
    """
    Executes an empirical GPU load benchmark suite across concurrency tiers.
    """
    model_alias = payload.get("model_alias", "vocalis-7b-instruct")
    concurrency_levels = payload.get("concurrency_levels", [1, 5, 10, 20])
    
    scenario = BenchmarkScenarioConfig(
        concurrency_levels=concurrency_levels,
        prompt_tokens=payload.get("prompt_tokens", 150),
        generate_tokens=payload.get("generate_tokens", 40),
    )

    try:
        report = await benchmark_harness.run_benchmark(
            model_alias=model_alias,
            scenario=scenario,
        )
        return report
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Benchmark execution failed: {str(e)}")

@router.get("/results")
async def list_benchmark_results(
    limit: int = Query(default=10, le=50),
    auth_ctx: TenantContext = Depends(authenticate_internal_request),
):
    """
    Lists historical benchmark artifacts.
    """
    reports_dir = config.artifacts_dir / "benchmarks"
    if not reports_dir.exists():
        return {"reports": []}

    reports = []
    files = sorted(reports_dir.glob("*.json"), key=lambda p: p.stat().st_mtime, reverse=True)
    for f in files[:limit]:
        try:
            with open(f, "r", encoding="utf-8") as fp:
                data = json.load(fp)
                reports.append(data)
        except Exception:
            continue

    return {"reports": reports}

@router.get("/results/{benchmark_id}")
async def get_benchmark_result(
    benchmark_id: str,
    auth_ctx: TenantContext = Depends(authenticate_internal_request),
):
    """
    Fetches a specific benchmark result by ID.
    """
    report_file = config.artifacts_dir / "benchmarks" / f"{benchmark_id}.json"
    if not report_file.exists():
        raise HTTPException(status_code=404, detail=f"Benchmark report '{benchmark_id}' not found.")

    with open(report_file, "r", encoding="utf-8") as fp:
        data = json.load(fp)
    return data

@router.get("/capacity")
async def get_certified_capacity(
    model_alias: str = Query(default="vocalis-7b-instruct"),
    auth_ctx: TenantContext = Depends(authenticate_internal_request),
):
    """
    Returns the latest empirical certified capacity for the given model tier.
    """
    reports_dir = config.artifacts_dir / "benchmarks"
    latest_report = None
    if reports_dir.exists():
        files = sorted(reports_dir.glob("*.json"), key=lambda p: p.stat().st_mtime, reverse=True)
        for f in files:
            try:
                with open(f, "r", encoding="utf-8") as fp:
                    data = json.load(fp)
                    if data.get("model_alias") == model_alias:
                        latest_report = data
                        break
            except Exception:
                continue

    if not latest_report:
        return {
            "model_alias": model_alias,
            "certified_capacity_calls": 0,
            "status": "UNCERTIFIED",
            "message": "No empirical benchmark has been executed yet on this GPU host.",
        }

    return {
        "model_alias": model_alias,
        "certified_capacity_calls": latest_report.get("certified_capacity_calls", 0),
        "status": latest_report.get("slo_compliance_status", "UNKNOWN"),
        "latest_benchmark_id": latest_report.get("benchmark_id"),
        "timestamp": latest_report.get("timestamp"),
    }

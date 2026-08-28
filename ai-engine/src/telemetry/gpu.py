import os
from typing import Dict, Any, List
import psutil

try:
    import torch
    TORCH_AVAILABLE = True
except ImportError:
    TORCH_AVAILABLE = False

def get_hardware_telemetry() -> Dict[str, Any]:
    """Inspects CUDA GPU, MPS, CPU, and RAM allocation telemetry."""
    telemetry = {
        "cuda_available": False,
        "device_name": "CPU",
        "device_count": 0,
        "gpus": [],
        "system_ram": {},
    }

    # System Memory
    vm = psutil.virtual_memory()
    telemetry["system_ram"] = {
        "total_gb": round(vm.total / (1024**3), 2),
        "available_gb": round(vm.available / (1024**3), 2),
        "used_percent": vm.percent,
    }

    if not TORCH_AVAILABLE:
        return telemetry

    if torch.cuda.is_available():
        telemetry["cuda_available"] = True
        telemetry["device_count"] = torch.cuda.device_count()
        telemetry["device_name"] = torch.cuda.get_device_name(0)

        gpu_list = []
        for i in range(torch.cuda.device_count()):
            props = torch.cuda.get_device_properties(i)
            allocated = torch.cuda.memory_allocated(i)
            reserved = torch.cuda.memory_reserved(i)
            total = props.total_memory

            gpu_list.append({
                "index": i,
                "name": props.name,
                "total_vram_gb": round(total / (1024**3), 2),
                "allocated_vram_gb": round(allocated / (1024**3), 2),
                "reserved_vram_gb": round(reserved / (1024**3), 2),
                "free_vram_gb": round((total - allocated) / (1024**3), 2),
                "utilization_percent": round((allocated / total) * 100, 1),
            })
        telemetry["gpus"] = gpu_list
    elif hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
        telemetry["device_name"] = "Apple Silicon MPS"

    return telemetry

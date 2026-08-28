# GPU Capacity Benchmark Report: `bench_1787808673415_a9119d`
**Model Tier**: `vocalis-3b-fast` | **Hardware**: `CPU` | **CUDA**: `DISABLED (CPU)`
**Certified Voice Capacity**: **`0 Concurrent Calls`** (NOT_CERTIFIED)

### Empirical Concurrency Matrix

| Concurrency | TTFT p50 (ms) | TTFT p95 (ms) | TTFT p99 (ms) | Stream TPS | Agg TPS | KV Cache % | SLO Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
|  1 calls |   26.7 |   26.7 |   26.7 |  50.2 |   50.2 |  1.8% | ✅ PASS |
|  2 calls |   20.6 |   20.7 |   20.7 |  45.9 |   91.9 |  3.6% | ✅ PASS |

### Voice Calling SLO Criteria:
- **p95 TTFT Target**: `< 300ms` (Real-time conversation baseline)
- **p99 TTFT Threshold**: `< 450ms`
- **Error Rate**: `0.00%`
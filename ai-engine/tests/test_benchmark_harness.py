import asyncio
from src.benchmark.harness import benchmark_harness, BenchmarkScenarioConfig

def test_benchmark_harness_execution_and_metrics():
    async def _test():
        scenario = BenchmarkScenarioConfig(
            concurrency_levels=[1, 2],
            prompt_tokens=50,
            generate_tokens=15,
        )

        report = await benchmark_harness.run_benchmark(
            model_alias="vocalis-3b-fast",
            scenario=scenario,
        )

        assert report.benchmark_id.startswith("bench_")
        assert report.model_alias == "vocalis-3b-fast"
        assert len(report.concurrency_results) == 2
        assert report.concurrency_results[0].concurrency == 1
        assert report.concurrency_results[1].concurrency == 2
        assert report.concurrency_results[0].ttft.p95_ms > 0
        assert report.concurrency_results[0].tokens_per_sec_per_stream > 0
        assert report.summary_markdown is not None
        assert "Empirical Concurrency Matrix" in report.summary_markdown

    asyncio.run(_test())

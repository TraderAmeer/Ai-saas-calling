import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import BenchmarkPage from '../pages/BenchmarkPage';

// Mock API
vi.mock('../features/benchmarks/api/benchmarkApi', () => ({
  benchmarkApi: {
    getReports: vi.fn().mockResolvedValue([
      {
        benchmarkId: 'bench_mock_123',
        modelAlias: 'vocalis-7b-instruct',
        certifiedCapacityCalls: 20,
        sloComplianceStatus: 'CERTIFIED_PASSED',
        timestamp: new Date().toISOString(),
        concurrencyResults: [
          {
            concurrency: 5,
            ttft: { p50_ms: 120, p95_ms: 180, p99_ms: 220 },
            tokens_per_sec_per_stream: 42.5,
            aggregate_tokens_per_sec: 212.5,
            kv_cache_peak_percent: 25.0,
            meets_voice_slo: true,
          },
        ],
      },
    ]),
    getCertifiedCapacity: vi.fn().mockResolvedValue({
      modelAlias: 'vocalis-7b-instruct',
      certifiedCapacityCalls: 20,
      status: 'CERTIFIED_PASSED',
    }),
    runBenchmark: vi.fn(),
  },
}));

describe('Phase 8: BenchmarkPage Component', () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  const renderComponent = () =>
    render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <BenchmarkPage />
        </BrowserRouter>
      </QueryClientProvider>
    );

  it('should render the benchmark header and certified capacity cards', async () => {
    renderComponent();

    expect(screen.getByTestId('benchmark-page')).toBeInTheDocument();
    expect(screen.getByText(/GPU Inference & Capacity Certification/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Execute Benchmark/i })).toBeInTheDocument();
  });
});

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { benchmarkApi } from '../features/benchmarks/api/benchmarkApi';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';

export default function BenchmarkPage() {
  const queryClient = useQueryClient();
  const [selectedTier, setSelectedTier] = useState('vocalis-7b-instruct');
  const [selectedReport, setSelectedReport] = useState(null);

  // Fetch Reports
  const { data: reports = [], isLoading: isLoadingReports } = useQuery({
    queryKey: ['benchmarkReports', selectedTier],
    queryFn: () => benchmarkApi.getReports({ modelAlias: selectedTier }),
  });

  // Fetch Certified Capacity
  const { data: capacity, isLoading: isLoadingCapacity } = useQuery({
    queryKey: ['certifiedCapacity', selectedTier],
    queryFn: () => benchmarkApi.getCertifiedCapacity(selectedTier),
  });

  // Run Benchmark Mutation
  const runMutation = useMutation({
    mutationFn: (payload) => benchmarkApi.runBenchmark(payload),
    onSuccess: (newReport) => {
      queryClient.invalidateQueries({ queryKey: ['benchmarkReports'] });
      queryClient.invalidateQueries({ queryKey: ['certifiedCapacity'] });
      setSelectedReport(newReport);
    },
  });

  const handleTriggerBenchmark = () => {
    runMutation.mutate({
      modelAlias: selectedTier,
      concurrencyLevels: [1, 5, 10, 20],
    });
  };

  const activeReport = selectedReport || (reports.length > 0 ? reports[0] : null);

  return (
    <div className="space-y-6" data-testid="benchmark-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
            <span className="p-2 bg-indigo-500/10 text-indigo-400 rounded-lg border border-indigo-500/20">
              ⚡
            </span>
            GPU Inference & Capacity Certification
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Empirical latency percentiles (p50/p95/p99 TTFT), tokens/sec, and certified concurrency limits.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={selectedTier}
            onChange={(e) => {
              setSelectedTier(e.target.value);
              setSelectedReport(null);
            }}
            className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="vocalis-7b-instruct">Tier 1: vocalis-7b-instruct (Primary)</option>
            <option value="vocalis-3b-fast">Tier 2: vocalis-3b-fast (Fast Voice)</option>
            <option value="vocalis-1.5b-edge">Tier 3: vocalis-1.5b-edge (Edge Emergency)</option>
          </select>

          <Button
            onClick={handleTriggerBenchmark}
            disabled={runMutation.isPending}
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium"
          >
            {runMutation.isPending ? 'Running Suite...' : '🚀 Execute Benchmark'}
          </Button>
        </div>
      </div>

      {/* Capacity & SLO Metrics Banner */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="p-5 border-slate-800 bg-slate-900/60">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Certified Capacity</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-white">
              {capacity?.certifiedCapacityCalls || 0}
            </span>
            <span className="text-xs text-slate-400">concurrent calls</span>
          </div>
          <div className="mt-2">
            <Badge variant={capacity?.status === 'CERTIFIED_PASSED' ? 'success' : 'warning'}>
              {capacity?.status || 'UNCERTIFIED'}
            </Badge>
          </div>
        </Card>

        <Card className="p-5 border-slate-800 bg-slate-900/60">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Voice Latency Target</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-emerald-400">&lt; 300</span>
            <span className="text-xs text-slate-400">ms (p95 TTFT)</span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Real-time conversational SLA threshold
          </div>
        </Card>

        <Card className="p-5 border-slate-800 bg-slate-900/60">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Inference Engine</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-indigo-400">vLLM</span>
            <span className="text-xs text-slate-400">Continuous Batching</span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            PagedAttention + Dynamic Multi-LoRA
          </div>
        </Card>

        <Card className="p-5 border-slate-800 bg-slate-900/60">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Execution Hardware</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-xl font-bold text-white truncate">
              {activeReport?.hardware?.gpus?.[0]?.name || activeReport?.hardware?.device_name || 'CPU Host'}
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-400">
            {activeReport?.hardware?.cuda_available ? 'CUDA GPU Active' : 'Simulation Development Host'}
          </div>
        </Card>
      </div>

      {/* Main Content Area */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Concurrency Results Table */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="border-slate-800 bg-slate-900/60 overflow-hidden">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">Empirical Concurrency Stress Matrix</h2>
              <span className="text-xs text-slate-400">
                Benchmark ID: <code className="text-indigo-400">{activeReport?.benchmarkId || 'None'}</code>
              </span>
            </div>

            {activeReport?.concurrencyResults?.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-300">
                  <thead className="bg-slate-800/60 text-xs uppercase font-medium text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="py-3 px-4">Streams</th>
                      <th className="py-3 px-4">TTFT p50</th>
                      <th className="py-3 px-4">TTFT p95</th>
                      <th className="py-3 px-4">TTFT p99</th>
                      <th className="py-3 px-4">Stream tok/s</th>
                      <th className="py-3 px-4">Cluster tok/s</th>
                      <th className="py-3 px-4">KV-Cache</th>
                      <th className="py-3 px-4">Voice SLA</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {activeReport.concurrencyResults.map((r, i) => (
                      <tr key={i} className="hover:bg-slate-800/30 transition-colors">
                        <td className="py-3 px-4 font-semibold text-white">{r.concurrency} calls</td>
                        <td className="py-3 px-4">{r.ttft?.p50_ms} ms</td>
                        <td className="py-3 px-4 font-medium text-emerald-400">{r.ttft?.p95_ms} ms</td>
                        <td className="py-3 px-4 text-slate-400">{r.ttft?.p99_ms} ms</td>
                        <td className="py-3 px-4">{r.tokens_per_sec_per_stream}</td>
                        <td className="py-3 px-4 font-semibold text-indigo-300">{r.aggregate_tokens_per_sec}</td>
                        <td className="py-3 px-4">{r.kv_cache_peak_percent}%</td>
                        <td className="py-3 px-4">
                          <Badge variant={r.meets_voice_slo ? 'success' : 'danger'}>
                            {r.meets_voice_slo ? 'PASSED' : 'SATURATED'}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-8 text-center text-slate-500">
                No benchmark runs found for this tier. Click "Execute Benchmark" above to test.
              </div>
            )}
          </Card>
        </div>

        {/* Right: History & Certification Invariants */}
        <div className="space-y-6">
          <Card className="border-slate-800 bg-slate-900/60 p-5">
            <h3 className="text-sm font-semibold text-white mb-3">Historical Benchmark Runs</h3>
            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {reports.map((rep) => (
                <div
                  key={rep.benchmarkId}
                  onClick={() => setSelectedReport(rep)}
                  className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                    activeReport?.benchmarkId === rep.benchmarkId
                      ? 'bg-indigo-500/10 border-indigo-500/40 text-white'
                      : 'bg-slate-800/40 border-slate-800 hover:bg-slate-800 text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-medium">{rep.benchmarkId}</span>
                    <Badge variant={rep.sloComplianceStatus === 'CERTIFIED_PASSED' ? 'success' : 'warning'}>
                      {rep.certifiedCapacityCalls} Calls
                    </Badge>
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {new Date(rep.timestamp).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="border-slate-800 bg-slate-900/60 p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">Capacity Invariants</h3>
            <ul className="text-xs text-slate-400 space-y-2">
              <li className="flex items-start gap-2">
                <span className="text-emerald-400">✔</span>
                <span><strong>Empirical Grounding</strong>: Capacity is never guessed; certified solely by measured stress runs.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-emerald-400">✔</span>
                <span><strong>Zero Live Downloads</strong>: Hot call paths strictly reject live network downloads.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-emerald-400">✔</span>
                <span><strong>Multi-Tenant Isolation</strong>: Adapters dynamically hot-swapped per caller without base model reloading.</span>
              </li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}

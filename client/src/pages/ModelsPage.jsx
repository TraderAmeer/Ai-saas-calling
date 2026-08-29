import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Cpu,
  Server,
  Zap,
  ShieldCheck,
  Activity,
  Layers,
  Sparkles,
  CheckCircle2,
  HardDrive,
  BarChart3,
  Flame,
  ArrowRight,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';
import { customModelApi } from '../features/models/api/customModelApi';
import { agentApi } from '../features/agents/api/agentApi';

export const ModelsPage = () => {
  const queryClient = useQueryClient();
  const [agentSelections, setAgentSelections] = useState({});
  const { data: healthData, isLoading: healthLoading } = useQuery({
    queryKey: ['custom-models-health'],
    queryFn: () => customModelApi.getEngineHealth(),
    refetchInterval: 10000,
  });

  const { data: customModelsData, isLoading: modelsLoading } = useQuery({
    queryKey: ['custom-models-list'],
    queryFn: () => customModelApi.listCustomModels({ limit: 50 }),
  });
  const { data: agentsData } = useQuery({ queryKey: ['agents-for-lora'], queryFn: () => agentApi.listAgents({ limit: 100 }) });
  const assignMutation = useMutation({
    mutationFn: ({ modelId, agentId }) => customModelApi.assignToAgent(modelId, agentId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['agents-for-lora'] }),
  });

  const health = healthData || {};
  const telemetry = health.telemetry || {};
  const gpus = telemetry.gpus || [];
  const metrics = health.metrics || {};
  const customModels = customModelsData?.models || [];
  const agents = agentsData?.agents || [];

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-6">
      {/* Top Architecture Invariant Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-indigo-900/40 relative overflow-hidden">
        <div className="absolute right-0 top-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-[11px] font-bold uppercase tracking-wider">
                100% Platform Owned
              </span>
              <span className="flex items-center gap-1 text-[11px] text-emerald-400 font-semibold">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                Zero External LLM Dependency
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Vocalis Self-Hosted AI Control Plane
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              All conversational intelligence, prompt tokens, and task-specific LoRA adapters execute on our private, self-hosted open-weight model infrastructure with hardware acceleration.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link to="/app/models/fine-tune">
              <Button variant="primary" size="md" leftIcon={Flame}>
                Launch LoRA Fine-Tuning Studio
              </Button>
            </Link>
          </div>
        </div>

        {/* Invariant Tags */}
        <div className="mt-6 pt-6 border-t border-indigo-900/50 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span><strong>Production LLM:</strong> Vocalis (Self-Hosted)</span>
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <Zap className="w-4 h-4 text-amber-400" />
            <span><strong>Fallback Tiers:</strong> 7B ➔ 3B ➔ 1.5B ➔ 503</span>
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <Server className="w-4 h-4 text-indigo-400" />
            <span><strong>Telephony:</strong> Carrier Isolated (PSTN Only)</span>
          </div>
        </div>
      </div>

      {/* Logical Deployment Tiers Catalog */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Logical Deployment Tiers</h3>
            <p className="text-xs text-slate-500">Autonomous fallback cascade for voice and conversational sessions.</p>
          </div>
          <Badge variant="success" size="sm">
            Self-Hosted Routing Active
          </Badge>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Tier 1: 7B Primary */}
          <div className="bg-white rounded-2xl border-2 border-indigo-600 shadow-sm p-5 space-y-4 relative overflow-hidden">
            <div className="absolute top-0 right-0 bg-indigo-600 text-white text-[10px] font-bold px-3 py-1 rounded-bl-xl uppercase tracking-wider">
              Primary Tier
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Cpu className="w-5 h-5 text-indigo-600" />
                <h4 className="font-bold text-slate-900 text-sm font-mono">vocalis-7b-instruct</h4>
              </div>
              <p className="text-xs text-slate-500">High-accuracy conversational reasoning & multi-tool calling.</p>
            </div>

            <div className="space-y-2 text-xs pt-2 border-t border-slate-100">
              <div className="flex justify-between">
                <span className="text-slate-400">Foundation Base:</span>
                <span className="font-semibold text-slate-700">Qwen-2.5 7B</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Context Window:</span>
                <span className="font-mono font-semibold text-slate-700">8,192 Tokens</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Quantization:</span>
                <span className="font-mono font-semibold text-slate-700">FP16 / BF16</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">LoRA Support:</span>
                <span className="text-emerald-600 font-semibold">Enabled (Dynamic PEFT)</span>
              </div>
            </div>
          </div>

          {/* Tier 2: 3B Fast */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4 relative">
            <div className="absolute top-0 right-0 bg-amber-500 text-white text-[10px] font-bold px-3 py-1 rounded-bl-xl uppercase tracking-wider">
              Fast Fallback
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Zap className="w-5 h-5 text-amber-500" />
                <h4 className="font-bold text-slate-900 text-sm font-mono">vocalis-3b-fast</h4>
              </div>
              <p className="text-xs text-slate-500">Optimized for low-latency live voice stream turns (&lt;150ms TTFT).</p>
            </div>

            <div className="space-y-2 text-xs pt-2 border-t border-slate-100">
              <div className="flex justify-between">
                <span className="text-slate-400">Foundation Base:</span>
                <span className="font-semibold text-slate-700">Llama-3.2 3B</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Context Window:</span>
                <span className="font-mono font-semibold text-slate-700">8,192 Tokens</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Quantization:</span>
                <span className="font-mono font-semibold text-slate-700">FP16</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">LoRA Support:</span>
                <span className="text-emerald-600 font-semibold">Enabled</span>
              </div>
            </div>
          </div>

          {/* Tier 3: 1.5B Edge */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4 relative">
            <div className="absolute top-0 right-0 bg-slate-700 text-white text-[10px] font-bold px-3 py-1 rounded-bl-xl uppercase tracking-wider">
              Edge Fallback
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Layers className="w-5 h-5 text-slate-700" />
                <h4 className="font-bold text-slate-900 text-sm font-mono">vocalis-1.5b-edge</h4>
              </div>
              <p className="text-xs text-slate-500">High-efficiency emergency fallback tier for peak traffic loads.</p>
            </div>

            <div className="space-y-2 text-xs pt-2 border-t border-slate-100">
              <div className="flex justify-between">
                <span className="text-slate-400">Foundation Base:</span>
                <span className="font-semibold text-slate-700">Qwen-2.5 1.5B</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Context Window:</span>
                <span className="font-mono font-semibold text-slate-700">4,096 Tokens</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Quantization:</span>
                <span className="font-mono font-semibold text-slate-700">FP16</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">LoRA Support:</span>
                <span className="text-emerald-600 font-semibold">Enabled</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Real-Time Hardware & Inference Telemetry */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900">Hardware & GPU Telemetry</h3>
            </div>
            <Badge variant={telemetry.cuda_available ? 'success' : 'neutral'} size="sm">
              {telemetry.cuda_available ? 'CUDA Accelerated' : 'CPU Runtime'}
            </Badge>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Compute Device:</span>
              <span className="font-semibold text-slate-800">{telemetry.device_name || 'CPU Engine'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">System RAM:</span>
              <span className="font-mono text-slate-800">
                {telemetry.system_ram?.available_gb || 0}GB available / {telemetry.system_ram?.total_gb || 0}GB total
              </span>
            </div>
            {gpus.length > 0 && (
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/60 space-y-1.5">
                <div className="flex justify-between font-semibold text-slate-800">
                  <span>{gpus[0].name}</span>
                  <span className="font-mono text-indigo-600">{gpus[0].utilization_percent}% Used</span>
                </div>
                <div className="flex justify-between text-[11px] text-slate-500">
                  <span>Allocated VRAM: {gpus[0].allocated_vram_gb} GB</span>
                  <span>Total VRAM: {gpus[0].total_vram_gb} GB</span>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-600" />
              <h3 className="text-sm font-bold text-slate-900">Inference Throughput & Uptime</h3>
            </div>
            <span className="text-xs text-slate-400 font-mono">Uptime: {metrics.uptime_seconds || 0}s</span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Total Tokens Generated</span>
              <span className="text-lg font-bold text-slate-900 font-mono mt-0.5 block">
                {metrics.total_tokens || 0}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Generation Speed</span>
              <span className="text-lg font-bold text-emerald-600 font-mono mt-0.5 block">
                {metrics.avg_tokens_per_sec || 0} t/s
              </span>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Completed Inferences</span>
              <span className="text-lg font-bold text-slate-900 font-mono mt-0.5 block">
                {metrics.completed_requests || 0}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Active Stream Requests</span>
              <span className="text-lg font-bold text-indigo-600 font-mono mt-0.5 block">
                {metrics.active_requests || 0}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Tenant LoRA Checkpoints Catalog */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50/50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">Tenant LoRA Checkpoints & Adapters</h3>
          </div>
          <Link to="/app/models/fine-tune">
            <span className="text-xs text-indigo-600 font-semibold hover:underline flex items-center gap-1">
              Train New Adapter <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        </div>

        {modelsLoading ? (
          <div className="p-8 text-center text-slate-400 text-xs">Loading custom model checkpoints...</div>
        ) : customModels.length === 0 ? (
          <div className="p-12 text-center">
            <Flame className="w-10 h-10 mx-auto text-slate-300 mb-3" />
            <h4 className="text-slate-800 font-semibold text-sm">No Custom LoRA Checkpoints Yet</h4>
            <p className="text-slate-500 text-xs mt-1">Fine-tune an open-weight foundation model with your business dialogue records.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Adapter Name</th>
                  <th className="py-3 px-4">Base Foundation</th>
                  <th className="py-3 px-4">Version</th>
                  <th className="py-3 px-4">Validation Loss</th>
                  <th className="py-3 px-4">Accuracy</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Activate in Agent</th>
                  <th className="py-3 px-4 text-right">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customModels.map((m) => (
                  <tr key={m._id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-slate-900">{m.name}</td>
                    <td className="py-3.5 px-4 text-slate-600 font-mono">{m.logicalAlias}</td>
                    <td className="py-3.5 px-4 font-mono text-indigo-600 font-semibold">{m.modelVersion}</td>
                    <td className="py-3.5 px-4 font-mono text-slate-700">
                      {m.evaluationMetrics?.validationLoss || '—'}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-emerald-600 font-semibold">
                      {m.evaluationMetrics?.benchmarkAccuracyPercent ? `${m.evaluationMetrics.benchmarkAccuracyPercent}%` : '—'}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge variant={m.status === 'ready' ? 'success' : m.status === 'training' ? 'warning' : 'neutral'} size="sm">
                        {m.status}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 min-w-56">
                      {m.status === 'ready' ? (
                        <div className="flex gap-2">
                          <select
                            value={agentSelections[m._id] || ''}
                            onChange={(e) => setAgentSelections((current) => ({ ...current, [m._id]: e.target.value }))}
                            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                          >
                            <option value="">Select agent</option>
                            {agents.map((agent) => <option key={agent._id} value={agent._id}>{agent.name}</option>)}
                          </select>
                          <Button
                            size="sm"
                            disabled={!agentSelections[m._id] || assignMutation.isPending}
                            onClick={() => assignMutation.mutate({ modelId: m._id, agentId: agentSelections[m._id] })}
                          >Use</Button>
                        </div>
                      ) : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-400">
                      {new Date(m.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default ModelsPage;

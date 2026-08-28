import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Flame,
  ArrowLeft,
  Sliders,
  Database,
  CheckCircle,
  Activity,
  Play,
  StopCircle,
  BarChart2,
  TrendingDown,
  Sparkles,
  Layers,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';
import { customModelApi } from '../features/models/api/customModelApi';

export const FineTuningPage = () => {
  const queryClient = useQueryClient();
  const [modelName, setModelName] = useState('');
  const [baseModelAlias, setBaseModelAlias] = useState('vocalis-7b-instruct');
  const [epochs, setEpochs] = useState(3);
  const [learningRate, setLearningRate] = useState(0.0002);
  const [loraR, setLoraR] = useState(16);
  const [datasetJson, setDatasetJson] = useState(
    JSON.stringify(
      [
        {
          messages: [
            { role: 'user', content: 'What are your store hours?' },
            { role: 'assistant', content: 'We are open Monday to Friday from 8:00 AM to 6:00 PM.' },
          ],
        },
        {
          messages: [
            { role: 'user', content: 'How do I cancel my reservation?' },
            { role: 'assistant', content: 'You can cancel anytime up to 2 hours before your scheduled time without penalty.' },
          ],
        },
      ],
      null,
      2
    )
  );
  const [formError, setFormError] = useState(null);

  // Fetch training jobs
  const { data: jobsData, isLoading: jobsLoading } = useQuery({
    queryKey: ['training-jobs-list'],
    queryFn: () => customModelApi.listTrainingJobs({ limit: 20 }),
    refetchInterval: 3000,
  });

  // Start training mutation
  const trainMutation = useMutation({
    mutationFn: (payload) => customModelApi.startTrainingJob(payload),
    onSuccess: () => {
      setModelName('');
      setFormError(null);
      queryClient.invalidateQueries({ queryKey: ['training-jobs-list'] });
    },
    onError: (err) => {
      setFormError(err.response?.data?.message || err.message || 'Failed to start training job');
    },
  });

  // Cancel training mutation
  const cancelMutation = useMutation({
    mutationFn: (jobId) => customModelApi.cancelTrainingJob(jobId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['training-jobs-list'] });
    },
  });

  const handleStartTraining = (e) => {
    e.preventDefault();
    setFormError(null);

    let parsedDataset = [];
    try {
      parsedDataset = JSON.parse(datasetJson);
      if (!Array.isArray(parsedDataset) || parsedDataset.length < 2) {
        throw new Error('Dataset must be a JSON array with at least 2 multi-turn examples.');
      }
    } catch (parseErr) {
      setFormError(`Dataset JSON Error: ${parseErr.message}`);
      return;
    }

    trainMutation.mutate({
      name: modelName || `Custom ${baseModelAlias} Adapter`,
      baseModelAlias,
      dataset: parsedDataset,
      hyperparameters: {
        epochs: parseInt(epochs, 10),
        learningRate: parseFloat(learningRate),
        loraR: parseInt(loraR, 10),
      },
    });
  };

  const jobs = jobsData?.jobs || [];

  return (
    <div className="p-4 sm:p-8 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to="/app/models">
            <button
              type="button"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900">LoRA Fine-Tuning Studio</h1>
              <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 text-[10px] font-bold uppercase border border-amber-200">
                PEFT / LoRA
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Train custom task-specific LoRA adapters on top of our self-hosted open-weight foundation models.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Fine-Tuning Form (2 Cols) */}
        <div className="lg:col-span-2 space-y-5">
          <form onSubmit={handleStartTraining} className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <Sliders className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900">Training Job Configuration</h3>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Model Adapter Name *</label>
                <input
                  type="text"
                  value={modelName}
                  onChange={(e) => setModelName(e.target.value)}
                  placeholder="e.g. Retail Support LoRA v1"
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Base Open-Weight Model *</label>
                <select
                  value={baseModelAlias}
                  onChange={(e) => setBaseModelAlias(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 bg-white"
                >
                  <option value="vocalis-7b-instruct">vocalis-7b-instruct (Qwen-2.5 7B Base)</option>
                  <option value="vocalis-3b-fast">vocalis-3b-fast (Llama-3.2 3B Base)</option>
                  <option value="vocalis-1.5b-edge">vocalis-1.5b-edge (Qwen-2.5 1.5B Base)</option>
                </select>
              </div>
            </div>

            {/* Hyperparameters */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/60 grid grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Epochs</label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={epochs}
                  onChange={(e) => setEpochs(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Learning Rate</label>
                <input
                  type="number"
                  step="0.00005"
                  value={learningRate}
                  onChange={(e) => setLearningRate(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">LoRA Rank (r)</label>
                <select
                  value={loraR}
                  onChange={(e) => setLoraR(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="8">r = 8 (Lightweight)</option>
                  <option value="16">r = 16 (Standard)</option>
                  <option value="32">r = 32 (High Capacity)</option>
                </select>
              </div>
            </div>

            {/* Dataset JSON Editor */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block font-medium text-slate-700 text-xs">
                  ChatML Conversational Dataset (JSON Array) *
                </label>
                <span className="text-[10px] text-slate-400">Strictly tenant-isolated training</span>
              </div>
              <textarea
                value={datasetJson}
                onChange={(e) => setDatasetJson(e.target.value)}
                rows={8}
                className="w-full p-3 font-mono text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 bg-slate-900 text-emerald-400"
              />
            </div>

            <div className="flex items-center justify-end pt-2">
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={trainMutation.isPending}
                leftIcon={Play}
              >
                Dispatch Fine-Tuning Job
              </Button>
            </div>
          </form>
        </div>

        {/* Right: Architecture Info & Recent Jobs */}
        <div className="space-y-4">
          <div className="bg-indigo-900 text-white rounded-2xl p-5 shadow-xs space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-300" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-200">Zero Base Model Mutation</h4>
            </div>
            <p className="text-xs text-indigo-100 leading-relaxed">
              Base open-weight weights remain 100% immutable and read-only. LoRA trains lightweight rank decomposition matrices that are dynamically attached during inference.
            </p>
          </div>

          {/* Training Jobs List */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Activity className="w-4 h-4 text-indigo-600" />
              <span>Active & Recent Training Jobs</span>
            </h3>

            {jobs.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">No fine-tuning jobs recorded yet.</p>
            ) : (
              <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                {jobs.map((j) => (
                  <div key={j._id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 font-mono text-[11px] truncate max-w-[140px]">
                        {j.jobId}
                      </span>
                      <Badge
                        variant={j.status === 'completed' ? 'success' : j.status === 'training' || j.status === 'preparing' ? 'warning' : 'neutral'}
                        size="sm"
                      >
                        {j.status}
                      </Badge>
                    </div>

                    {/* Progress Bar */}
                    {['preparing', 'training', 'evaluating'].includes(j.status) && (
                      <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                        <div
                          className="bg-indigo-600 h-1.5 rounded-full transition-all duration-300"
                          style={{ width: `${j.progressPercent || 10}%` }}
                        />
                      </div>
                    )}

                    {j.evalMetrics?.validationLoss && (
                      <div className="flex justify-between text-[11px] text-slate-600">
                        <span>Val Loss: <strong className="text-slate-900">{j.evalMetrics.validationLoss}</strong></span>
                        <span>Accuracy: <strong className="text-emerald-600">{j.evalMetrics.benchmarkAccuracyPercent}%</strong></span>
                      </div>
                    )}

                    {['queued', 'preparing', 'training'].includes(j.status) && (
                      <div className="pt-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => cancelMutation.mutate(j.jobId)}
                          className="text-[10px] text-rose-500 hover:text-rose-700 font-semibold"
                        >
                          Cancel Job
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default FineTuningPage;

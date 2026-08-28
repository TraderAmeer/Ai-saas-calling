import React from 'react';
import { Cpu, DollarSign, Clock, Zap } from 'lucide-react';
import Badge from '../../../components/ui/Badge';

export const TraceViewer = ({ metrics = {}, provider, model }) => {
  return (
    <div className="flex flex-wrap items-center gap-3 p-2.5 bg-slate-900 text-slate-100 rounded-lg text-xs font-mono">
      <div className="flex items-center gap-1.5 text-indigo-300">
        <Cpu className="w-3.5 h-3.5" />
        <span>{provider || 'AI'}:{model || 'model'}</span>
      </div>

      <div className="h-3 w-px bg-slate-700" />

      <div className="flex items-center gap-1.5 text-slate-300">
        <Zap className="w-3.5 h-3.5 text-amber-400" />
        <span>{metrics.totalTokens || 0} tokens</span>
        <span className="text-[10px] text-slate-400">({metrics.inputTokens || 0} in / {metrics.outputTokens || 0} out)</span>
      </div>

      <div className="h-3 w-px bg-slate-700" />

      <div className="flex items-center gap-1 text-emerald-400">
        <DollarSign className="w-3.5 h-3.5" />
        <span>${((metrics.estimatedCostUsdCents || 0) / 100).toFixed(4)}</span>
      </div>

      {metrics.latencyMs !== undefined && (
        <>
          <div className="h-3 w-px bg-slate-700" />
          <div className="flex items-center gap-1 text-slate-400">
            <Clock className="w-3.5 h-3.5" />
            <span>{metrics.latencyMs}ms</span>
          </div>
        </>
      )}
    </div>
  );
};

export default TraceViewer;

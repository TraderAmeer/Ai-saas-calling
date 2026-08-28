import React, { useState } from 'react';
import { Wrench, ChevronDown, ChevronUp, CheckCircle, AlertCircle } from 'lucide-react';
import Badge from '../../../components/ui/Badge';

export const ToolCallInspector = ({ toolCalls = [], toolResult = null }) => {
  const [isOpen, setIsOpen] = useState(false);

  if (!toolCalls || toolCalls.length === 0) return null;

  return (
    <div className="my-2 border border-slate-200 rounded-lg bg-slate-50/80 overflow-hidden text-xs">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between px-3 py-2 text-left text-slate-700 hover:bg-slate-100 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Wrench className="w-3.5 h-3.5 text-indigo-600" />
          <span className="font-semibold text-slate-800">
            Tool Execution: {toolCalls.map((t) => t.name).join(', ')}
          </span>
          <Badge variant="info" size="sm">
            {toolCalls.length} {toolCalls.length === 1 ? 'call' : 'calls'}
          </Badge>
        </div>
        {isOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
      </button>

      {isOpen && (
        <div className="p-3 border-t border-slate-200 space-y-2 bg-white font-mono text-[11px]">
          {toolCalls.map((tc, idx) => (
            <div key={idx} className="space-y-1">
              <div className="text-slate-500 font-semibold">Function: {tc.name}</div>
              <div className="text-slate-700 bg-slate-50 p-2 rounded border border-slate-100 overflow-x-auto">
                <span className="text-slate-400 block mb-0.5">// Arguments</span>
                {JSON.stringify(tc.arguments, null, 2)}
              </div>
            </div>
          ))}

          {toolResult && (
            <div className="mt-2 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-1.5 text-emerald-700 font-semibold mb-1">
                <CheckCircle className="w-3 h-3 text-emerald-600" />
                <span>Tool Response</span>
              </div>
              <pre className="text-slate-700 bg-emerald-50/50 p-2 rounded border border-emerald-100 overflow-x-auto max-h-32 text-[10px]">
                {toolResult}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ToolCallInspector;

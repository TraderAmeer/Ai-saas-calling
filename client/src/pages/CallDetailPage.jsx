import React from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  PhoneCall,
  PhoneIncoming,
  PhoneOutgoing,
  Clock,
  DollarSign,
  Bot,
  User,
  Activity,
  Cpu,
  Volume2,
  ShieldCheck,
  Disc,
  StopCircle,
} from 'lucide-react';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';
import ErrorState from '../components/ui/ErrorState';
import ToolCallInspector from '../features/conversation/components/ToolCallInspector';
import CitationAccordion from '../features/conversation/components/CitationAccordion';
import { telephonyApi } from '../features/telephony/api/telephonyApi';

export const CallDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: call, isLoading, isError, error } = useQuery({
    queryKey: ['call-detail', id],
    queryFn: () => telephonyApi.getCallById(id),
  });

  const { data: events = [] } = useQuery({
    queryKey: ['call-events', id],
    queryFn: () => telephonyApi.getCallEvents(id),
  });

  const terminateMutation = useMutation({
    mutationFn: () => telephonyApi.terminateCall(id, 'agent_hangup'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['call-detail', id] });
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-16">
        <Spinner size="lg" className="text-indigo-600" />
      </div>
    );
  }

  if (isError || !call) {
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <ErrorState
          title="Call Record Not Found"
          message={error?.message || 'Unable to load call details.'}
          action={
            <Button variant="secondary" onClick={() => navigate('/app/calls')}>
              Back to Calls
            </Button>
          }
        />
      </div>
    );
  }

  const isInbound = call.direction === 'inbound';
  const formatDuration = (sec = 0) => `${Math.floor(sec / 60)}m ${(sec % 60).toString().padStart(2, '0')}s`;

  return (
    <div className="p-4 sm:p-8 max-w-6xl mx-auto space-y-6">
      {/* Top Navigation */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to="/app/calls">
            <button
              type="button"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900">
                {isInbound ? call.fromNumber : call.toNumber}
              </h1>
              <Badge variant={call.status === 'completed' ? 'success' : call.status === 'active' ? 'info' : 'neutral'}>
                {call.status}
              </Badge>
              <span className="text-xs text-slate-400 font-mono">({call.telephonyProvider})</span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Call ID: <span className="font-mono">{call.providerCallId}</span>
            </p>
          </div>
        </div>

        {['initiating', 'ringing', 'answered', 'active'].includes(call.status) && (
          <Button
            variant="danger"
            size="sm"
            leftIcon={StopCircle}
            isLoading={terminateMutation.isPending}
            onClick={() => terminateMutation.mutate()}
          >
            Hang Up Call
          </Button>
        )}
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Duration</span>
          <div className="mt-1 text-base font-bold text-slate-900 font-mono">{formatDuration(call.durationSeconds)}</div>
          <span className="text-[10px] text-slate-400">PSTN billable</span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Total Cost</span>
          <div className="mt-1 text-base font-bold text-emerald-600 font-mono">
            ${((call.cost?.totalCostCents || 0) / 100).toFixed(4)}
          </div>
          <span className="text-[10px] text-slate-400">PSTN + STT + LLM + TTS</span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">AI Voice Agent</span>
          <div className="mt-1 text-xs font-bold text-slate-800 truncate">{call.agentId?.name || 'Unassigned'}</div>
          <span className="text-[10px] text-indigo-600 font-semibold">
            v{call.agentVersionId?.versionNumber || 1} Published
          </span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Outcome</span>
          <div className="mt-1 text-xs font-bold text-slate-800 capitalize">
            {call.terminationReason?.replace('_', ' ') || 'Normal'}
          </div>
          <span className="text-[10px] text-slate-400">{new Date(call.createdAt).toLocaleTimeString()}</span>
        </div>
      </div>

      {/* Main Content Split: Event Timeline & Dialogue Transcript */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Dialogue Transcript (2 Cols) */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-indigo-600" />
              <span>Voice Conversation Transcript</span>
            </h3>

            {events.filter((e) => ['speech.started', 'transcript.final', 'ai.response'].includes(e.eventType)).length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-xs">
                No speech transcripts recorded for this call.
              </div>
            ) : (
              <div className="space-y-3.5">
                {events.map((ev) => {
                  if (ev.eventType === 'transcript.final') {
                    return (
                      <div key={ev._id} className="flex gap-2.5 max-w-[85%] ml-auto flex-row-reverse text-xs">
                        <div className="w-7 h-7 rounded-lg bg-slate-800 text-white flex items-center justify-center flex-shrink-0">
                          <User className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <div className="p-3 rounded-2xl bg-indigo-600 text-white rounded-tr-xs">
                            <p>{ev.payload?.text}</p>
                          </div>
                          <span className="text-[10px] text-slate-400 block text-right mt-0.5">
                            Caller • Seq #{ev.sequenceNumber}
                          </span>
                        </div>
                      </div>
                    );
                  }

                  if (ev.eventType === 'ai.response') {
                    return (
                      <div key={ev._id} className="flex gap-2.5 max-w-[85%] mr-auto text-xs">
                        <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                          <Bot className="w-3.5 h-3.5" />
                        </div>
                        <div className="space-y-1">
                          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 rounded-tl-xs">
                            <p>{ev.payload?.response}</p>
                            {ev.payload?.toolCalls?.length > 0 && (
                              <ToolCallInspector toolCalls={ev.payload.toolCalls} />
                            )}
                            {ev.payload?.citations?.length > 0 && (
                              <CitationAccordion citations={ev.payload.citations} />
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[10px] text-slate-400 px-1">
                            <span>AI Agent • Seq #{ev.sequenceNumber}</span>
                            {ev.latencyMs && <span>• {ev.latencyMs}ms</span>}
                          </div>
                        </div>
                      </div>
                    );
                  }

                  return null;
                })}
              </div>
            )}
          </div>

          {/* Recording Player Card */}
          {call.recording?.status === 'completed' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                  <Disc className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-800">Call Audio Recording</h4>
                  <p className="text-[11px] text-slate-500">Secured & encrypted storage</p>
                </div>
              </div>
              <audio controls className="h-8 max-w-xs">
                <source src={call.recording.recordingUrlSafeReference} type="audio/wav" />
                Your browser does not support audio playback.
              </audio>
            </div>
          )}
        </div>

        {/* Right: Technical Diagnostic Breakdown */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-600" />
              <span>Cost & Latency Profiler</span>
            </h3>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Telephony PSTN:</span>
                <span className="font-mono text-slate-800">${((call.cost?.telephonyCostCents || 0) / 100).toFixed(4)}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Speech-To-Text (STT):</span>
                <span className="font-mono text-slate-800">${((call.cost?.sttCostCents || 0) / 100).toFixed(4)}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">LLM Inference (Our AI):</span>
                <span className="font-mono text-slate-800">${((call.cost?.llmCostCents || 0) / 100).toFixed(4)}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Text-To-Speech (TTS):</span>
                <span className="font-mono text-slate-800">${((call.cost?.ttsCostCents || 0) / 100).toFixed(4)}</span>
              </div>
              <div className="flex justify-between pt-2 font-bold text-slate-900">
                <span>Total Call Cost:</span>
                <span className="font-mono text-emerald-600">${((call.cost?.totalCostCents || 0) / 100).toFixed(4)}</span>
              </div>
            </div>
          </div>

          {/* Ordered Event Stream */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-indigo-600" />
              <span>Event Audit Trail</span>
            </h3>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1 text-xs">
              {events.map((ev) => (
                <div key={ev._id} className="p-2 rounded bg-slate-50 border border-slate-100 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800">{ev.eventType}</span>
                    <span className="text-slate-400 font-mono">Seq #{ev.sequenceNumber}</span>
                  </div>
                  <span className="text-slate-400 text-[10px]">
                    {new Date(ev.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CallDetailPage;

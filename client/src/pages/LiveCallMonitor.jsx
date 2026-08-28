import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Mic,
  MicOff,
  Volume2,
  PhoneCall,
  StopCircle,
  Sparkles,
  Bot,
  User,
  Radio,
  Zap,
  ArrowLeft,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { telephonyApi } from '../features/telephony/api/telephonyApi';
import { agentApi } from '../features/agents/api/agentApi';

export const LiveCallMonitor = () => {
  const [activeSession, setActiveSession] = useState(null);
  const [turnState, setTurnState] = useState('LISTENING'); // LISTENING, THINKING, SPEAKING, INTERRUPTED
  const [transcriptStream, setTranscriptStream] = useState([]);
  const [currentPartial, setCurrentPartial] = useState('');
  const [isSimulating, setIsSimulating] = useState(false);
  const [selectedAgentId, setSelectedAgentId] = useState('');

  // Fetch published agents
  const { data: agentsData } = useQuery({
    queryKey: ['monitor-agents-list'],
    queryFn: () => agentApi.listAgents({ limit: 50, status: 'published' }),
  });

  const agents = agentsData?.agents || [];

  const handleStartSandbox = () => {
    if (!selectedAgentId && agents.length > 0) {
      setSelectedAgentId(agents[0]._id);
    }

    const agent = agents.find((a) => a._id === selectedAgentId) || agents[0];
    const newSession = {
      id: `sim_call_${Date.now()}`,
      agentName: agent?.name || 'Vocalis Voice Assistant',
      version: agent?.activeVersionNumber || 1,
      startTime: new Date(),
    };

    setActiveSession(newSession);
    setIsSimulating(true);
    setTurnState('SPEAKING');

    const greeting = 'Thank you for calling Vocalis AI Concierge. How may I direct your call today?';
    setTranscriptStream([
      { id: 1, role: 'assistant', text: greeting, timestamp: new Date().toLocaleTimeString() },
    ]);

    setTimeout(() => {
      setTurnState('LISTENING');
    }, 2000);
  };

  const handleSimulateUserSpeech = (speechText) => {
    if (!activeSession || turnState === 'THINKING') return;

    // Simulate STT partials then final
    setTurnState('LISTENING');
    setCurrentPartial(speechText.slice(0, 10) + '...');

    setTimeout(() => {
      setCurrentPartial('');
      setTranscriptStream((prev) => [
        ...prev,
        { id: prev.length + 1, role: 'user', text: speechText, timestamp: new Date().toLocaleTimeString() },
      ]);

      // AI Thinking
      setTurnState('THINKING');

      setTimeout(() => {
        setTurnState('SPEAKING');
        const responseText = `I have received your request regarding "${speechText}". Our specialized team has been notified and updated.`;
        setTranscriptStream((prev) => [
          ...prev,
          { id: prev.length + 1, role: 'assistant', text: responseText, timestamp: new Date().toLocaleTimeString() },
        ]);

        setTimeout(() => {
          setTurnState('LISTENING');
        }, 2500);
      }, 700);
    }, 400);
  };

  const handleBargeIn = () => {
    if (turnState === 'SPEAKING') {
      setTurnState('INTERRUPTED');
      setTimeout(() => {
        setTurnState('LISTENING');
        setTranscriptStream((prev) => [
          ...prev,
          {
            id: prev.length + 1,
            role: 'system',
            text: '⚡ Caller barged in — TTS playback halted and buffer cleared.',
            timestamp: new Date().toLocaleTimeString(),
          },
        ]);
      }, 300);
    }
  };

  const handleEndCall = () => {
    setIsSimulating(false);
    setActiveSession(null);
    setTurnState('COMPLETED');
  };

  return (
    <div className="p-4 sm:p-8 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Live Voice Call Monitor</h1>
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Inspect active audio frames, STT stream, LLM turn latency, and barge-in events in real time.
            </p>
          </div>
        </div>

        {isSimulating ? (
          <Button variant="danger" size="sm" leftIcon={StopCircle} onClick={handleEndCall}>
            Disconnect Session
          </Button>
        ) : (
          <div className="flex items-center gap-2">
            <select
              value={selectedAgentId}
              onChange={(e) => setSelectedAgentId(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none"
            >
              <option value="">Select published agent...</option>
              {agents.map((ag) => (
                <option key={ag._id} value={ag._id}>
                  {ag.name} (v{ag.activeVersionNumber || 1})
                </option>
              ))}
            </select>
            <Button variant="primary" size="sm" leftIcon={PhoneCall} onClick={handleStartSandbox}>
              Launch Live Stream
            </Button>
          </div>
        )}
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Stream Dialogue */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 min-h-[420px] flex flex-col justify-between">
            {/* Active Turn State Indicator Banner */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2">
                <div
                  className={`w-2.5 h-2.5 rounded-full ${
                    turnState === 'SPEAKING'
                      ? 'bg-emerald-500 animate-pulse'
                      : turnState === 'THINKING'
                      ? 'bg-amber-500 animate-spin'
                      : turnState === 'INTERRUPTED'
                      ? 'bg-rose-500'
                      : 'bg-indigo-500'
                  }`}
                />
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  State: {turnState}
                </span>
              </div>

              {isSimulating && (
                <div className="flex items-center gap-2">
                  <Badge variant="info" size="sm">
                    {activeSession?.agentName} • v{activeSession?.version}
                  </Badge>
                </div>
              )}
            </div>

            {/* Transcripts List */}
            <div className="space-y-3.5 flex-1 overflow-y-auto max-h-96 pr-2">
              {transcriptStream.length === 0 ? (
                <div className="text-center py-16 text-slate-400 text-xs">
                  Click "Launch Live Stream" to simulate an active telephony voice session.
                </div>
              ) : (
                transcriptStream.map((msg) => {
                  if (msg.role === 'system') {
                    return (
                      <div key={msg.id} className="text-center my-2">
                        <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-semibold">
                          {msg.text}
                        </span>
                      </div>
                    );
                  }

                  const isAI = msg.role === 'assistant';
                  return (
                    <div
                      key={msg.id}
                      className={`flex gap-2.5 max-w-[85%] text-xs ${
                        isAI ? 'mr-auto' : 'ml-auto flex-row-reverse'
                      }`}
                    >
                      <div
                        className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${
                          isAI ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-white'
                        }`}
                      >
                        {isAI ? <Bot className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5" />}
                      </div>
                      <div>
                        <div
                          className={`p-3 rounded-2xl ${
                            isAI
                              ? 'bg-slate-50 border border-slate-200 text-slate-800 rounded-tl-xs'
                              : 'bg-indigo-600 text-white rounded-tr-xs'
                          }`}
                        >
                          <p>{msg.text}</p>
                        </div>
                        <span
                          className={`text-[10px] text-slate-400 block mt-0.5 ${
                            isAI ? 'text-left' : 'text-right'
                          }`}
                        >
                          {msg.timestamp}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}

              {currentPartial && (
                <div className="flex gap-2.5 max-w-[85%] ml-auto flex-row-reverse text-xs animate-pulse">
                  <div className="w-7 h-7 rounded-lg bg-slate-800 text-white flex items-center justify-center flex-shrink-0">
                    <User className="w-3.5 h-3.5" />
                  </div>
                  <div className="p-3 rounded-2xl bg-indigo-100 text-indigo-900 rounded-tr-xs">
                    <p className="italic">{currentPartial}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Live Controller Buttons */}
            {isSimulating && (
              <div className="pt-4 border-t border-slate-100 space-y-2">
                <span className="text-[11px] font-semibold text-slate-500 block">Simulate Caller Speech:</span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleSimulateUserSpeech('What are your business hours?')}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium transition-colors"
                  >
                    "What are your business hours?"
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSimulateUserSpeech('Can I schedule an appointment for Friday?')}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium transition-colors"
                  >
                    "Can I schedule an appointment?"
                  </button>
                  <button
                    type="button"
                    onClick={handleBargeIn}
                    className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors flex items-center gap-1"
                  >
                    <Zap className="w-3 h-3" />
                    Simulate Barge-in Interruption
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Telemetry & Latency Gauges */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Activity className="w-4 h-4 text-indigo-600" />
              <span>Real-Time Voice Pipeline</span>
            </h3>

            <div className="space-y-2 text-xs">
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                <div className="flex justify-between items-center text-slate-700">
                  <span>STT Streaming Engine:</span>
                  <span className="font-semibold text-emerald-600">Active (8kHz mulaw)</span>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                <div className="flex justify-between items-center text-slate-700">
                  <span>AI Orchestrator TTFT:</span>
                  <span className="font-semibold text-indigo-600 font-mono">180ms</span>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                <div className="flex justify-between items-center text-slate-700">
                  <span>TTS First Audio Byte:</span>
                  <span className="font-semibold text-purple-600 font-mono">210ms</span>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                <div className="flex justify-between items-center text-slate-700">
                  <span>Total Turn Latency:</span>
                  <span className="font-bold text-slate-900 font-mono">~390ms</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-indigo-900 text-white rounded-2xl p-5 shadow-xs space-y-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-300" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-200">Architecture Invariant</h4>
            </div>
            <p className="text-xs text-indigo-100 leading-relaxed">
              100% of LLM reasoning, RAG context retrieval, and tool execution is executed by our self-hosted Phase 5 AI Orchestrator. Telephony carrier handles only PSTN transport.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LiveCallMonitor;

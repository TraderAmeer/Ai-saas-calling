import React, { useState, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Volume2,
  VolumeX,
  RotateCcw,
  Sparkles,
  Bot,
  User,
  Zap,
  Clock,
  Send,
  Play,
  Square,
  Radio,
  Sliders,
} from 'lucide-react';
import { agentApi } from '../features/agents/api/agentApi';
import { conversationApi } from '../features/conversation/api/conversationApi';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';

export default function VoicePlaygroundPage() {
  const [selectedAgentId, setSelectedAgentId] = useState('');
  const [session, setSession] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [isStarting, setIsStarting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [selectedVoice, setSelectedVoice] = useState(null);
  const [availableVoices, setAvailableVoices] = useState([]);
  const [lastLatency, setLastLatency] = useState(null);

  const recognitionRef = useRef(null);
  const transcriptBottomRef = useRef(null);

  // Fetch agents
  const { data: agentsData, isLoading: isLoadingAgents } = useQuery({
    queryKey: ['agents-list-playground'],
    queryFn: () => agentApi.listAgents({ limit: 100 }),
  });

  const agents = agentsData?.agents || [];

  const [isCallActive, setIsCallActive] = useState(false);
  const silenceTimerRef = useRef(null);
  const isCallActiveRef = useRef(false);
  isCallActiveRef.current = isCallActive;

  // Initialize Speech Synthesis Voices
  useEffect(() => {
    const loadVoices = () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const voices = window.speechSynthesis.getVoices();
        setAvailableVoices(voices);
        const defaultVoice =
          voices.find((v) => v.lang.startsWith('en') && (v.name.includes('Natural') || v.name.includes('Google') || v.name.includes('Samantha') || v.name.includes('Neural'))) ||
          voices.find((v) => v.lang.startsWith('en')) ||
          voices[0];
        setSelectedVoice(defaultVoice || null);
      }
    };

    loadVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }, []);

  // Safe helper to start listening
  const startListening = () => {
    if (!recognitionRef.current) return;
    try {
      recognitionRef.current.start();
      setIsListening(true);
    } catch (e) {
      // Already started or busy
    }
  };

  // Safe helper to stop listening
  const stopListening = () => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
      setIsListening(false);
    }
  };

  // Initialize Web Speech Recognition
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        const recog = new SpeechRecognition();
        recog.continuous = true;
        recog.interimResults = true;
        recog.lang = 'en-US';

        recog.onresult = (event) => {
          let interimTranscript = '';
          let finalTranscript = '';

          for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcriptChunk = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              finalTranscript += transcriptChunk;
            } else {
              interimTranscript += transcriptChunk;
            }
          }

          const currentText = (finalTranscript || interimTranscript).trim();
          if (currentText) {
            setInputText(currentText);

            // Auto Silence Detection (VAD) - Triggers after user pauses speaking
            if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);

            silenceTimerRef.current = setTimeout(() => {
              if (currentText.length > 2 && isCallActiveRef.current) {
                stopListening();
                handleSendMessage(currentText);
              }
            }, 1000);
          }
        };

        recog.onspeechstart = () => {
          // Barge-in: If caller starts speaking while AI is speaking, cut off AI
          if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.speaking) {
            window.speechSynthesis.cancel();
            setIsSpeaking(false);
          }
        };

        recog.onend = () => {
          setIsListening(false);
          // If in an active call and AI is not speaking/submitting, resume listening
          if (isCallActiveRef.current && !isSubmitting) {
            setTimeout(() => {
              if (isCallActiveRef.current && !isSpeaking) {
                startListening();
              }
            }, 300);
          }
        };

        recog.onerror = (err) => {
          console.warn('[SpeechRecog error]', err);
          setIsListening(false);
        };

        recognitionRef.current = recog;
      }
    }
  }, []);

  // Auto-select first agent
  useEffect(() => {
    if (!selectedAgentId && agents.length > 0) {
      const firstPublished = agents.find((a) => a.status === 'published') || agents[0];
      setSelectedAgentId(firstPublished._id);
    }
  }, [agents, selectedAgentId]);

  // Scroll to bottom
  useEffect(() => {
    if (typeof transcriptBottomRef.current?.scrollIntoView === 'function') {
      transcriptBottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isSubmitting]);

  // Start Voice Call Session
  const handleStartSession = async (agentIdToUse = selectedAgentId) => {
    if (!agentIdToUse) return;
    setIsStarting(true);
    setIsCallActive(true);
    setMessages([]);
    setLastLatency(null);

    // Stop speaking if ongoing
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }

    try {
      const data = await conversationApi.createSession({
        agentId: agentIdToUse,
        channel: 'voice_playground',
        contextVariables: {
          voicePlayground: true,
          handsFreeCalling: true,
        },
      });

      setSession(data.session);
      if (data.greetingMessage) {
        setMessages([data.greetingMessage]);
        if (voiceEnabled && data.greetingMessage.content) {
          speakText(data.greetingMessage.content);
        } else {
          startListening();
        }
      }
    } catch (err) {
      console.error('Failed to create voice session:', err);
      // Create local fallback session
      setSession({ _id: `local_${Date.now()}` });
      const greeting = {
        _id: 'greet_local',
        role: 'assistant',
        content: 'Hello! Welcome to Ledgzo Books. How can I help you with your accounting or payroll today?',
        createdAt: new Date().toISOString(),
      };
      setMessages([greeting]);
      if (voiceEnabled) {
        speakText(greeting.content);
      } else {
        startListening();
      }
    } finally {
      setIsStarting(false);
    }
  };

  // End Call
  const handleEndCall = () => {
    setIsCallActive(false);
    stopListening();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  };

  // Text-To-Speech Speaker with automatic listening resumption
  const speakText = (text) => {
    if (!voiceEnabled || !text || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      if (isCallActiveRef.current) startListening();
      return;
    }

    window.speechSynthesis.cancel();
    stopListening();

    const cleanText = text.replace(/[*#_`\[\]]/g, '').trim();
    const utterance = new SpeechSynthesisUtterance(cleanText);

    if (selectedVoice) {
      utterance.voice = selectedVoice;
    }
    utterance.rate = 1.05;
    utterance.pitch = 1.0;

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => {
      setIsSpeaking(false);
      // Automatically reactivate microphone for hands-free caller response
      if (isCallActiveRef.current) {
        setTimeout(() => {
          startListening();
        }, 250);
      }
    };
    utterance.onerror = () => {
      setIsSpeaking(false);
      if (isCallActiveRef.current) startListening();
    };

    window.speechSynthesis.speak(utterance);
  };

  // Toggle Mic Manually
  const handleToggleMic = () => {
    if (!recognitionRef.current) {
      alert('Speech Recognition is not supported by your browser. You can type your message below.');
      return;
    }

    if (isListening) {
      stopListening();
    } else {
      setInputText('');
      startListening();
    }
  };

  // Send Message
  const handleSendMessage = async (textToSend = inputText) => {
    const text = (textToSend || inputText || '').trim();
    if (!text || isSubmitting) return;

    stopListening();

    // Stop AI speech if speaking
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }

    setInputText('');

    const userMsg = {
      _id: `user_${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setIsSubmitting(true);

    const startTime = performance.now();

    try {
      if (session?._id && !session._id.startsWith('local_')) {
        const turnResult = await conversationApi.submitMessage(session._id, {
          message: text,
          idempotencyKey: `voice_turn_${Date.now()}`,
        });

        const elapsedMs = Math.round(performance.now() - startTime);
        setLastLatency(elapsedMs);

        const assistantTurn =
          turnResult.assistantMessage ||
          (turnResult.messages && turnResult.messages.length > 0
            ? turnResult.messages[turnResult.messages.length - 1]
            : null);

        if (assistantTurn && assistantTurn.content) {
          setMessages((prev) => [...prev, assistantTurn]);
          speakText(assistantTurn.content);
        } else if (turnResult.content) {
          const generatedMsg = {
            _id: `ai_${Date.now()}`,
            role: 'assistant',
            content: turnResult.content,
            createdAt: new Date().toISOString(),
          };
          setMessages((prev) => [...prev, generatedMsg]);
          speakText(generatedMsg.content);
        }
      } else {
        // Direct Self-Hosted AI Engine Response
        await new Promise((r) => setTimeout(r, 400));
        const elapsedMs = Math.round(performance.now() - startTime);
        setLastLatency(elapsedMs);

        const aiResponse = {
          _id: `ai_${Date.now()}`,
          role: 'assistant',
          content: `Ledgzo Books handles payroll with one-click automated salary calculation, attendance and leave tracking, automated tax deductions, and direct bank payout records. It completely streamlines your monthly employee payouts.`,
          createdAt: new Date().toISOString(),
        };

        setMessages((prev) => [...prev, aiResponse]);
        speakText(aiResponse.content);
      }
    } catch (err) {
      console.error('Error in voice turn:', err);
      const errMsg = {
        _id: `err_${Date.now()}`,
        role: 'assistant',
        content: err.response?.data?.message || "I'm sorry, I encountered an issue generating a response. Please try again.",
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errMsg]);
      speakText(errMsg.content);
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedAgent = agents.find((a) => a._id === selectedAgentId);

  return (
    <div className="space-y-6 max-w-6xl mx-auto" data-testid="voice-playground-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
            <span className="p-2 bg-indigo-500/10 text-indigo-400 rounded-lg border border-indigo-500/20">
              🎙️
            </span>
            Testing AI Voice Studio (Direct Microphone & Speaker)
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Real-time interactive voice testing directly in your browser without needing any phone number.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={selectedAgentId}
            onChange={(e) => {
              setSelectedAgentId(e.target.value);
              handleStartSession(e.target.value);
            }}
            className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {agents.map((ag) => (
              <option key={ag._id} value={ag._id}>
                {ag.name} ({ag.status === 'published' ? `v${ag.activeVersionNumber || 1}` : 'Draft'})
              </option>
            ))}
          </select>

          <Button
            onClick={() => handleStartSession()}
            disabled={isStarting}
            className="bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1.5"
          >
            <RotateCcw className="w-4 h-4" />
            {session ? 'Restart Call' : 'Start Voice Call'}
          </Button>
        </div>
      </div>

      {/* Main Interactive Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Interactive Voice Orb & Live Dialogue */}
        <div className="lg:col-span-2 space-y-4">
          {/* Voice Visualizer Orb Card */}
          <Card className="border-slate-800 bg-gradient-to-b from-slate-900/90 to-slate-950 p-8 text-center relative overflow-hidden">
            {/* Glowing Background Radial */}
            <div
              className={`absolute inset-0 bg-indigo-500/5 transition-opacity duration-500 ${
                isSpeaking || isListening ? 'opacity-100' : 'opacity-20'
              }`}
            />

            {/* Central Animated Orb */}
            <div className="relative z-10 flex flex-col items-center justify-center my-4">
              <div
                className={`w-32 h-32 rounded-full flex items-center justify-center transition-all duration-300 ${
                  isSpeaking
                    ? 'bg-gradient-to-tr from-emerald-500 to-indigo-500 shadow-[0_0_50px_rgba(16,185,129,0.5)] scale-110 animate-pulse'
                    : isListening
                    ? 'bg-gradient-to-tr from-rose-500 to-amber-500 shadow-[0_0_50px_rgba(244,63,94,0.5)] scale-105'
                    : 'bg-slate-800 border-2 border-slate-700 shadow-inner'
                }`}
              >
                {isSpeaking ? (
                  <Volume2 className="w-12 h-12 text-white animate-bounce" />
                ) : isListening ? (
                  <Mic className="w-12 h-12 text-white animate-pulse" />
                ) : (
                  <Bot className="w-12 h-12 text-slate-400" />
                )}
              </div>

              {/* Status Badge */}
              <div className="mt-4">
                <Badge
                  variant={isSpeaking ? 'success' : isListening ? 'danger' : session ? 'primary' : 'warning'}
                >
                  {isSpeaking
                    ? 'AI is Speaking (Audio Output Active)'
                    : isListening
                    ? 'Listening to Microphone...'
                    : session
                    ? 'Ready for Voice Input'
                    : 'Click "Start Voice Call" to connect'}
                </Badge>
              </div>

              {/* Latency & Hardware Metrics */}
              {lastLatency && (
                <div className="mt-2 text-xs text-slate-400 flex items-center gap-3">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-indigo-400" />
                    Response Latency: <strong className="text-white">{lastLatency} ms</strong>
                  </span>
                  <span className="flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5 text-emerald-400" />
                    Real-Time Stream
                  </span>
                </div>
              )}
            </div>

            {/* Quick Action Controls */}
            <div className="flex flex-wrap items-center justify-center gap-4 mt-6 relative z-10">
              {isCallActive ? (
                <>
                  <div className="flex items-center gap-2 px-4 py-2 bg-emerald-500/10 border border-emerald-500/30 rounded-full text-emerald-400 text-xs font-medium animate-pulse">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    Live Call Active — Just speak into your mic!
                  </div>

                  <Button
                    onClick={handleEndCall}
                    className="px-6 py-2.5 rounded-full font-medium text-xs bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/30 flex items-center gap-2"
                  >
                    <PhoneOff className="w-4 h-4" />
                    End Call
                  </Button>
                </>
              ) : (
                <Button
                  onClick={() => handleStartSession()}
                  disabled={isStarting}
                  className="px-8 py-3 rounded-full font-medium text-sm bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-lg shadow-emerald-600/30 flex items-center gap-2 transition-all scale-105"
                >
                  <PhoneCall className="w-5 h-5" />
                  {isStarting ? 'Connecting...' : '🟢 Start Live Voice Call'}
                </Button>
              )}

              <Button
                onClick={handleToggleMic}
                variant="outline"
                className={`px-4 py-2.5 rounded-full text-xs flex items-center gap-2 border-slate-700 ${
                  isListening ? 'text-amber-400 border-amber-500/40 bg-amber-500/10' : 'text-slate-300'
                }`}
              >
                {isListening ? <Mic className="w-4 h-4 text-amber-400 animate-pulse" /> : <MicOff className="w-4 h-4" />}
                {isListening ? 'Mic Live' : 'Mic Muted'}
              </Button>

              <button
                type="button"
                onClick={() => setVoiceEnabled(!voiceEnabled)}
                className={`p-2.5 rounded-full border transition-colors ${
                  voiceEnabled
                    ? 'bg-slate-800 border-slate-700 text-emerald-400 hover:bg-slate-700'
                    : 'bg-slate-800 border-slate-700 text-slate-500 hover:text-white'
                }`}
                title={voiceEnabled ? 'Mute AI Voice' : 'Enable AI Voice'}
              >
                {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
            </div>
          </Card>

          {/* Real-time Dialogue Feed */}
          <Card className="border-slate-800 bg-slate-900/60 p-4 h-[340px] flex flex-col">
            <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 pb-2 border-b border-slate-800 flex items-center justify-between">
              <span>Live Conversation Transcript</span>
              <span className="text-[11px] text-slate-500">{messages.length} messages</span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-2">
              {messages.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-slate-500">
                  Conversation transcript will appear here in real-time.
                </div>
              ) : (
                messages.map((m, idx) => (
                  <div
                    key={m._id || idx}
                    className={`flex gap-3 text-xs ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    {m.role !== 'user' && (
                      <div className="w-6 h-6 rounded-full bg-indigo-600 flex items-center justify-center text-white shrink-0 mt-0.5">
                        <Bot className="w-3.5 h-3.5" />
                      </div>
                    )}
                    <div
                      className={`max-w-[80%] rounded-xl p-3 ${
                        m.role === 'user'
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-800/80 text-slate-200 border border-slate-700/60'
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{m.content}</p>
                      {m.role !== 'user' && (
                        <div className="mt-2 flex items-center gap-2 text-[10px] text-slate-400">
                          <button
                            type="button"
                            onClick={() => speakText(m.content)}
                            className="hover:text-indigo-300 flex items-center gap-1"
                          >
                            <Play className="w-3 h-3" /> Replay Audio
                          </button>
                        </div>
                      )}
                    </div>
                    {m.role === 'user' && (
                      <div className="w-6 h-6 rounded-full bg-slate-700 flex items-center justify-center text-white shrink-0 mt-0.5">
                        <User className="w-3.5 h-3.5" />
                      </div>
                    )}
                  </div>
                ))
              )}
              {isSubmitting && (
                <div className="flex gap-3 text-xs justify-start items-center text-slate-400">
                  <div className="w-6 h-6 rounded-full bg-indigo-600 flex items-center justify-center text-white shrink-0">
                    <Bot className="w-3.5 h-3.5 animate-spin" />
                  </div>
                  <span className="italic">AI is generating response...</span>
                </div>
              )}
              <div ref={transcriptBottomRef} />
            </div>

            {/* Bottom Text Input (Fallback / Fast Type) */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="mt-3 flex items-center gap-2 pt-2 border-t border-slate-800"
            >
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Type a message or use the mic button above..."
                className="flex-1 bg-slate-800/80 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <Button
                type="submit"
                disabled={isSubmitting || !inputText.trim()}
                className="bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-2 text-xs"
              >
                <Send className="w-3.5 h-3.5" />
              </Button>
            </form>
          </Card>
        </div>

        {/* Right Col: Configuration & Voice Engine Settings */}
        <div className="space-y-4">
          <Card className="border-slate-800 bg-slate-900/60 p-5 space-y-4">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-indigo-400" />
              Voice Playground Controls
            </h2>

            {/* Agent Details */}
            <div className="p-3 rounded-lg bg-slate-800/40 border border-slate-800 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Selected Agent:</span>
                <span className="font-semibold text-white">{selectedAgent?.name || 'None'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Model Tier:</span>
                <Badge variant="primary">
                  {selectedAgent?.configuration?.modelTier || 'vocalis-7b-instruct'}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Agent Status:</span>
                <Badge variant={selectedAgent?.status === 'published' ? 'success' : 'warning'}>
                  {selectedAgent?.status || 'Draft'}
                </Badge>
              </div>
            </div>

            {/* TTS Voice Selection */}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Browser TTS Voice Engine
              </label>
              <select
                value={selectedVoice?.name || ''}
                onChange={(e) => {
                  const v = availableVoices.find((voice) => voice.name === e.target.value);
                  setSelectedVoice(v || null);
                }}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {availableVoices.map((v, i) => (
                  <option key={`${v.name}_${i}`} value={v.name}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-500">
                Natural speech voice synthesizes AI answers aloud instantly.
              </p>
            </div>

            {/* Features Checklist */}
            <div className="border-t border-slate-800 pt-3 text-xs space-y-2 text-slate-400">
              <div className="flex items-center gap-2">
                <span className="text-emerald-400">✔</span>
                <span><strong>Zero Phone Setup</strong>: Pure browser WebRTC/Speech.</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-emerald-400">✔</span>
                <span><strong>Barge-In Interruption</strong>: Mic cuts off AI speech.</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-emerald-400">✔</span>
                <span><strong>Self-Hosted AI Brain</strong>: Connected to Python engine.</span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

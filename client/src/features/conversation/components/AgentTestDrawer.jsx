import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Send,
  RotateCcw,
  Bot,
  User,
  Sparkles,
  AlertCircle,
  Clock,
  Zap,
  DollarSign,
  Square,
} from 'lucide-react';
import Button from '../../../components/ui/Button';
import Badge from '../../../components/ui/Badge';
import ToolCallInspector from './ToolCallInspector';
import CitationAccordion from './CitationAccordion';
import TraceViewer from './TraceViewer';
import { conversationApi } from '../api/conversationApi';

export const AgentTestDrawer = ({ isOpen, onClose, agent, activeVersion }) => {
  const [session, setSession] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isStarting, setIsStarting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const messagesEndRef = useRef(null);
  const abortControllerRef = useRef(null);

  const scrollToBottom = () => {
    if (typeof messagesEndRef.current?.scrollIntoView === 'function') {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  };

  useEffect(() => {
    if (isOpen && agent) {
      handleStartSession();
    } else {
      handleResetSession();
    }
  }, [isOpen, agent?._id, activeVersion?._id]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, isSubmitting]);

  const handleStartSession = async () => {
    if (!agent) return;
    setIsStarting(true);
    setError(null);
    setMessages([]);

    try {
      const data = await conversationApi.createSession({
        agentId: agent._id,
        channel: 'web_chat',
        contextVariables: {
          testEnvironment: true,
          channel: 'browser_sandbox',
        },
      });

      setSession(data.session);
      if (data.greetingMessage) {
        setMessages([data.greetingMessage]);
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to start session. Ensure agent is published.');
    } finally {
      setIsStarting(false);
    }
  };

  const handleResetSession = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setSession(null);
    setMessages([]);
    setInputMessage('');
    setError(null);
    setIsSubmitting(false);
  };

  const handleSendMessage = async (e) => {
    e?.preventDefault();
    if (!inputMessage.trim() || !session || isSubmitting) return;

    const userText = inputMessage.trim();
    setInputMessage('');
    setError(null);

    // Optimistic user message append
    const tempUserMsg = {
      _id: `temp_${Date.now()}`,
      role: 'user',
      content: userText,
      sequenceNumber: messages.length + 1,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, tempUserMsg]);
    setIsSubmitting(true);

    try {
      const turnResult = await conversationApi.submitMessage(session._id, {
        message: userText,
        idempotencyKey: `client_turn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      });

      if (turnResult.session) {
        setSession(turnResult.session);
      }

      // Append assistant turn (and any intermediate tool results if present)
      setMessages((prev) => {
        const withoutTemp = prev.filter((m) => m._id !== tempUserMsg._id);
        const newTurns = [turnResult.userMessage];
        if (turnResult.assistantMessage) {
          newTurns.push(turnResult.assistantMessage);
        }
        return [...withoutTemp, ...newTurns];
      });
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Turn execution failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/40 backdrop-blur-xs flex justify-end">
      <div className="w-full max-w-xl bg-white shadow-2xl flex flex-col h-full border-l border-slate-200 animate-in slide-in-from-right duration-200">
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-sm shadow-indigo-100">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-800 text-sm">{agent?.name || 'Agent'}</h3>
                {activeVersion ? (
                  <Badge variant="success" size="sm">
                    v{activeVersion.versionNumber} Published
                  </Badge>
                ) : (
                  <Badge variant="warning" size="sm">
                    Draft Only
                  </Badge>
                )}
              </div>
              <p className="text-xs text-slate-500">AI Runtime Test Sandbox</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleStartSession}
              disabled={isStarting || isSubmitting}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/60 transition-colors"
              title="Reset Conversation"
            >
              <RotateCcw className={`w-4 h-4 ${isStarting ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/60 transition-colors"
              title="Close Drawer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Live Metrics Header */}
        {session && (
          <div className="px-4 py-2 border-b border-slate-100 bg-slate-900 text-slate-200">
            <TraceViewer
              metrics={session.metrics}
              provider={session.activeProvider}
              model={session.activeModel}
            />
          </div>
        )}

        {/* Conversation Thread */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/50">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Runtime Error: </span>
                <span>{error}</span>
              </div>
            </div>
          )}

          {isStarting && (
            <div className="flex items-center justify-center py-12 text-slate-400 text-xs gap-2">
              <Sparkles className="w-4 h-4 animate-spin text-indigo-600" />
              <span>Initializing runtime sandbox & grounding AgentVersion...</span>
            </div>
          )}

          {!isStarting && messages.length === 0 && !error && (
            <div className="text-center py-12 text-slate-400 text-xs">
              <Bot className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              <p>Type a message below to start testing the AI agent's responses.</p>
            </div>
          )}

          {messages.map((msg, idx) => {
            const isUser = msg.role === 'user';
            const isTool = msg.role === 'tool';

            if (isTool) {
              return (
                <div key={msg._id || idx} className="my-1">
                  <ToolCallInspector
                    toolCalls={[{ name: msg.toolName || 'Tool' }]}
                    toolResult={msg.content}
                  />
                </div>
              );
            }

            return (
              <div
                key={msg._id || idx}
                className={`flex gap-2.5 max-w-[85%] ${isUser ? 'ml-auto flex-row-reverse' : 'mr-auto'}`}
              >
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 text-xs ${
                    isUser
                      ? 'bg-slate-800 text-white'
                      : 'bg-indigo-600 text-white shadow-xs'
                  }`}
                >
                  {isUser ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
                </div>

                <div className="space-y-1">
                  <div
                    className={`p-3 rounded-2xl text-xs leading-relaxed ${
                      isUser
                        ? 'bg-indigo-600 text-white rounded-tr-xs'
                        : 'bg-white text-slate-800 border border-slate-200/80 rounded-tl-xs shadow-xs'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.content}</p>

                    {/* Tool Calls Accordion */}
                    {msg.toolCalls && msg.toolCalls.length > 0 && (
                      <ToolCallInspector toolCalls={msg.toolCalls} />
                    )}

                    {/* Citations Accordion */}
                    {msg.retrievedCitations && msg.retrievedCitations.length > 0 && (
                      <CitationAccordion citations={msg.retrievedCitations} />
                    )}
                  </div>

                  <div
                    className={`flex items-center gap-2 text-[10px] text-slate-400 px-1 ${
                      isUser ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    <span>Seq #{msg.sequenceNumber || idx + 1}</span>
                    {msg.latencyMs ? <span>• {msg.latencyMs}ms</span> : null}
                  </div>
                </div>
              </div>
            );
          })}

          {isSubmitting && (
            <div className="flex gap-2.5 max-w-[85%] mr-auto">
              <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center text-xs flex-shrink-0 animate-pulse">
                <Bot className="w-3.5 h-3.5" />
              </div>
              <div className="p-3 rounded-2xl bg-white border border-slate-200/80 rounded-tl-xs text-xs text-slate-400 flex items-center gap-1.5">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-indigo-600 animate-bounce" />
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-indigo-600 animate-bounce [animation-delay:0.2s]" />
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-indigo-600 animate-bounce [animation-delay:0.4s]" />
                <span className="ml-1 text-slate-500">Generating grounded response...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <div className="p-3.5 border-t border-slate-200 bg-white">
          <form onSubmit={handleSendMessage} className="flex items-center gap-2">
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              placeholder="Ask the AI agent anything to test its behavior..."
              disabled={isStarting || isSubmitting || !session}
              className="flex-1 px-3.5 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 disabled:bg-slate-50 disabled:text-slate-400"
            />
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={!inputMessage.trim() || isSubmitting || isStarting || !session}
              className="gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default AgentTestDrawer;

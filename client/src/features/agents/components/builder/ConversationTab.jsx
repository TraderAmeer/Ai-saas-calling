import React from 'react';
import { Mic, PhoneCall, Volume2, ShieldCheck, Clock } from 'lucide-react';
import Card, { CardHeader, CardContent } from '../../../../components/ui/Card';
import Select from '../../../../components/ui/Select';

export const ConversationTab = ({ values, onChange, disabled }) => {
  const conversation = values.conversation || {};

  const handleFieldChange = (field, value) => {
    onChange({
      ...values,
      conversation: {
        ...conversation,
        [field]: value,
      },
    });
  };

  const greetingModes = [
    { value: 'agent_speaks_first', label: 'Agent Speaks First — Immediately speaks primary greeting' },
    { value: 'wait_for_user', label: 'Wait for Caller — Waits for the human caller to speak first' },
  ];

  const interruptionLevels = [
    { value: 'low', label: 'Low — Agent rarely stops speaking unless long voice detected' },
    { value: 'medium', label: 'Medium (Standard) — Natural conversational interruptions' },
    { value: 'high', label: 'High — Highly responsive; stops immediately on any vocal input' },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <Card>
        <CardHeader
          title="Conversation Behavior & Audio Rules"
          description="Control real-time turn-taking, interruption thresholds, and maximum call limits."
        />
        <CardContent className="space-y-6">
          <Select
            label="Greeting Flow"
            options={greetingModes}
            value={conversation.greetingMode || 'agent_speaks_first'}
            onChange={(e) => handleFieldChange('greetingMode', e.target.value)}
            disabled={disabled}
            helperText="Defines which party initiates the verbal dialogue upon call bridge"
          />

          <Select
            label="Interruption Sensitivity"
            options={interruptionLevels}
            value={conversation.interruptionSensitivity || 'medium'}
            onChange={(e) => handleFieldChange('interruptionSensitivity', e.target.value)}
            disabled={disabled}
            helperText="How quickly the speech synthesizer pauses when the caller speaks over the agent"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-slate-100">
            {/* Silence Timeout */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 uppercase tracking-wider">
                  Silence Timeout
                </span>
                <span className="font-mono font-bold text-indigo-600">
                  {conversation.silenceTimeoutSeconds ?? 5} seconds
                </span>
              </div>
              <input
                type="range"
                min="2"
                max="20"
                value={conversation.silenceTimeoutSeconds ?? 5}
                onChange={(e) => handleFieldChange('silenceTimeoutSeconds', parseInt(e.target.value, 10))}
                disabled={disabled}
                className="w-full accent-indigo-600 cursor-pointer"
              />
              <p className="text-[11px] text-slate-400">
                Seconds of silence before agent prompts the caller.
              </p>
            </div>

            {/* Max Duration Safety Policy */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 uppercase tracking-wider">
                  Max Call Duration Policy
                </span>
                <span className="font-mono font-bold text-indigo-600">
                  {conversation.maxDurationMinutes ?? 15} mins
                </span>
              </div>
              <input
                type="range"
                min="1"
                max="60"
                value={conversation.maxDurationMinutes ?? 15}
                onChange={(e) => handleFieldChange('maxDurationMinutes', parseInt(e.target.value, 10))}
                disabled={disabled}
                className="w-full accent-indigo-600 cursor-pointer"
              />
              <p className="text-[11px] text-slate-400">
                Safety policy limit enforced by the telephony engine to prevent billing overruns.
              </p>
            </div>
          </div>

          {/* Noise Suppression */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-slate-800 block">
                Background Noise Suppression
              </span>
              <p className="text-[11px] text-slate-500">
                Filter out ambient background noise from the caller&apos;s audio stream
              </p>
            </div>
            <input
              type="checkbox"
              checked={conversation.backgroundNoiseSuppression ?? true}
              onChange={(e) => handleFieldChange('backgroundNoiseSuppression', e.target.checked)}
              disabled={disabled}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ConversationTab;

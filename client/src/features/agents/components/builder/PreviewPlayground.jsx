import React, { useState } from 'react';
import { Eye, Sparkles, Bot, PhoneCall, CheckCircle2, XCircle, Clock, Wrench } from 'lucide-react';
import Card, { CardHeader, CardContent } from '../../../../components/ui/Card';
import Badge from '../../../../components/ui/Badge';

export const PreviewPlayground = ({ agent, values }) => {
  const [mockCustomerName, setMockCustomerName] = useState('John Doe');
  const [mockCompanyName, setMockCompanyName] = useState('Acme Technologies');

  const identity = values.identity || {};
  const instructions = values.instructions || {};
  const voice = values.voice || {};
  const personality = values.personality || {};
  const conversation = values.conversation || {};
  const businessRules = values.businessRules || {};
  const transferRules = values.transferRules || {};
  const tools = values.tools || [];

  // Simulated variable substitution on system prompt & greeting
  const renderTemplate = (text) => {
    if (!text) return '';
    return text
      .replace(/\{\{customer_name\}\}/g, mockCustomerName || '{{customer_name}}')
      .replace(/\{\{company_name\}\}/g, identity.companyName || mockCompanyName || '{{company_name}}')
      .replace(/\{\{agent_name\}\}/g, agent?.name || '{{agent_name}}')
      .replace(/\{\{current_date\}\}/g, new Date().toLocaleDateString());
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <Card>
        <CardHeader
          title="Configuration Preview & Playground"
          description="Simulate prompt variable substitutions, preview first greeting speech, and verify configuration parameters without executing an LLM or audio engine."
        />
        <CardContent className="space-y-6">
          {/* Test Variables Input Bar */}
          <div className="p-4 bg-indigo-50/60 rounded-xl border border-indigo-100 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-900 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              Simulated Variable Test Inputs
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-indigo-800 mb-1">
                  {"{{customer_name}}"}
                </label>
                <input
                  type="text"
                  value={mockCustomerName}
                  onChange={(e) => setMockCustomerName(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs bg-white rounded-lg border border-indigo-200 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-indigo-800 mb-1">
                  {"{{company_name}}"}
                </label>
                <input
                  type="text"
                  value={mockCompanyName}
                  onChange={(e) => setMockCompanyName(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs bg-white rounded-lg border border-indigo-200 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>
          </div>

          {/* Section 1: Spoken Greeting Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <Bot className="w-4 h-4 text-indigo-600" />
                Rendered Spoken Greeting
              </span>
              <Badge variant="primary" size="sm">
                {conversation.greetingMode === 'wait_for_user' ? 'Waits for Caller' : 'Agent Speaks First'}
              </Badge>
            </div>

            <div className="p-4 rounded-xl bg-slate-900 text-white font-mono text-xs leading-relaxed border border-slate-800 shadow-md">
              <p className="text-indigo-300 mb-1">// Spoken audio script upon call bridge:</p>
              <p className="text-white">&ldquo;{renderTemplate(identity.greeting || 'No greeting defined.')}&rdquo;</p>
            </div>
          </div>

          {/* Section 2: Compiled System Prompt */}
          <div className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <Eye className="w-4 h-4 text-indigo-600" />
              Rendered Master System Prompt
            </span>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800 whitespace-pre-wrap max-h-60 overflow-y-auto leading-relaxed">
              {renderTemplate(instructions.systemPrompt || 'No system prompt defined.')}
            </div>
          </div>

          {/* Section 3: Summary Matrix */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 text-xs">
            {/* Personality Summary */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <span className="font-bold text-slate-800 block">Personality Profile</span>
              <div className="text-slate-600 space-y-0.5">
                <div>Tone: <strong className="capitalize text-slate-900">{personality.tone || 'Friendly'}</strong></div>
                <div>Formality: <strong>{personality.formality ?? 50}%</strong></div>
                <div>Empathy: <strong>{personality.empathy ?? 75}%</strong></div>
                <div>Verbosity: <strong>{personality.verbosity ?? 40}%</strong></div>
              </div>
            </div>

            {/* Voice & Language */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <span className="font-bold text-slate-800 block">Voice Acoustics</span>
              <div className="text-slate-600 space-y-0.5">
                <div>Voice: <strong className="text-slate-900">{voice.voiceName || voice.voiceId}</strong></div>
                <div>Speed: <strong>{voice.speed ?? 1.0}x</strong></div>
                <div>Pitch: <strong>{voice.pitch ?? 0}</strong></div>
              </div>
            </div>

            {/* Active Rules & Tools */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <span className="font-bold text-slate-800 block">Configured Capabilities</span>
              <div className="text-slate-600 space-y-0.5">
                <div>Tools: <strong>{tools.filter((t) => t.enabled).length} Active</strong></div>
                <div>Transfer: <strong>{transferRules.enabled ? 'Enabled' : 'Disabled'}</strong></div>
                <div>Hours: <strong>{businessRules.businessHoursOnly ? 'Restricted' : '24/7'}</strong></div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default PreviewPlayground;

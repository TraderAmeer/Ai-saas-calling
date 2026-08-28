import React, { useState } from 'react';
import { Sparkles, Plus, Trash2, ShieldAlert, BookOpen } from 'lucide-react';
import Card, { CardHeader, CardContent } from '../../../../components/ui/Card';
import Button from '../../../../components/ui/Button';

export const InstructionsTab = ({ values, onChange, disabled }) => {
  const instructions = values.instructions || {};
  const [newGuardrail, setNewGuardrail] = useState('');
  const [newForbidden, setNewForbidden] = useState('');

  const handleFieldChange = (field, value) => {
    onChange({
      ...values,
      instructions: {
        ...instructions,
        [field]: value,
      },
    });
  };

  const handleAddGuardrail = () => {
    if (!newGuardrail.trim()) return;
    const current = instructions.guardrails || [];
    handleFieldChange('guardrails', [...current, newGuardrail.trim()]);
    setNewGuardrail('');
  };

  const handleRemoveGuardrail = (index) => {
    const current = instructions.guardrails || [];
    handleFieldChange('guardrails', current.filter((_, i) => i !== index));
  };

  const handleAddForbidden = () => {
    if (!newForbidden.trim()) return;
    const current = instructions.forbiddenTopics || [];
    handleFieldChange('forbiddenTopics', [...current, newForbidden.trim()]);
    setNewForbidden('');
  };

  const handleRemoveForbidden = (index) => {
    const current = instructions.forbiddenTopics || [];
    handleFieldChange('forbiddenTopics', current.filter((_, i) => i !== index));
  };

  const insertVariable = (varName) => {
    const currentPrompt = instructions.systemPrompt || '';
    handleFieldChange('systemPrompt', currentPrompt + ` ${varName} `);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Main System Prompt */}
      <Card>
        <CardHeader
          title="System Instructions & Core Prompt"
          description="The master behavioral prompt that instructs the AI agent on how to handle business logic, qualify leads, and resolve caller requests."
        />
        <CardContent className="space-y-4">
          {/* Template Variables Helper */}
          <div className="bg-indigo-50/70 p-3 rounded-lg border border-indigo-100 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-indigo-900 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              Insert Template Variables:
            </span>
            {['{{customer_name}}', '{{company_name}}', '{{agent_name}}', '{{current_date}}'].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => insertVariable(v)}
                disabled={disabled}
                className="px-2 py-0.5 bg-white text-indigo-700 font-mono text-[11px] rounded border border-indigo-200 hover:border-indigo-400 transition-colors"
              >
                {v}
              </button>
            ))}
          </div>

          <div>
            <textarea
              rows={8}
              value={instructions.systemPrompt || ''}
              onChange={(e) => handleFieldChange('systemPrompt', e.target.value)}
              disabled={disabled}
              placeholder="You are an autonomous AI voice assistant for..."
              className="w-full px-3.5 py-2.5 text-xs font-mono rounded-lg border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-colors leading-relaxed"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Min 10 characters required for publishing. Clear, structured guidelines yield the highest voice response reliability.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Default Fallback Response
            </label>
            <textarea
              rows={2}
              value={instructions.fallbackBehavior || ''}
              onChange={(e) => handleFieldChange('fallbackBehavior', e.target.value)}
              disabled={disabled}
              placeholder="e.g. I'm sorry, I didn't quite catch that. Could you please rephrase?"
              className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-colors"
            />
          </div>
        </CardContent>
      </Card>

      {/* Safety Guardrails & Prohibited Topics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        {/* Guardrails */}
        <Card>
          <CardHeader
            title="Operational Guardrails"
            description="Rules the AI must always follow (e.g. Never disclose internal systems)"
          />
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="e.g. Always verify caller phone number"
                value={newGuardrail}
                onChange={(e) => setNewGuardrail(e.target.value)}
                disabled={disabled}
                className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-indigo-500"
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={handleAddGuardrail}
                disabled={disabled || !newGuardrail.trim()}
                leftIcon={Plus}
              >
                Add
              </Button>
            </div>

            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {(instructions.guardrails || []).map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200/80 text-xs text-slate-700"
                >
                  <span className="truncate pr-2">• {item}</span>
                  {!disabled && (
                    <button
                      type="button"
                      onClick={() => handleRemoveGuardrail(idx)}
                      className="text-slate-400 hover:text-rose-600 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
              {(instructions.guardrails || []).length === 0 && (
                <p className="text-[11px] text-slate-400 italic">No specific guardrails defined.</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Forbidden Topics */}
        <Card>
          <CardHeader
            title="Forbidden Topics"
            description="Restricted subjects that the agent must politely decline to discuss"
          />
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="e.g. Competitor pricing, Medical diagnosis"
                value={newForbidden}
                onChange={(e) => setNewForbidden(e.target.value)}
                disabled={disabled}
                className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-indigo-500"
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={handleAddForbidden}
                disabled={disabled || !newForbidden.trim()}
                leftIcon={Plus}
              >
                Add
              </Button>
            </div>

            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {(instructions.forbiddenTopics || []).map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-2 rounded-lg bg-rose-50/60 border border-rose-100 text-xs text-rose-800"
                >
                  <span className="truncate pr-2">• {item}</span>
                  {!disabled && (
                    <button
                      type="button"
                      onClick={() => handleRemoveForbidden(idx)}
                      className="text-rose-400 hover:text-rose-700 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
              {(instructions.forbiddenTopics || []).length === 0 && (
                <p className="text-[11px] text-slate-400 italic">No forbidden topics defined.</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default InstructionsTab;

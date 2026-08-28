import React, { useState } from 'react';
import { PhoneForwarded, Plus, Trash2, ShieldCheck, UserCheck } from 'lucide-react';
import Card, { CardHeader, CardContent } from '../../../../components/ui/Card';
import Input from '../../../../components/ui/Input';
import Select from '../../../../components/ui/Select';
import Button from '../../../../components/ui/Button';

export const TransferTab = ({ values, onChange, disabled }) => {
  const transferRules = values.transferRules || {};
  const [newPhrase, setNewPhrase] = useState('');

  const handleFieldChange = (field, value) => {
    onChange({
      ...values,
      transferRules: {
        ...transferRules,
        [field]: value,
      },
    });
  };

  const handleAddPhrase = () => {
    if (!newPhrase.trim()) return;
    const current = transferRules.triggerPhrases || [];
    handleFieldChange('triggerPhrases', [...current, newPhrase.trim()]);
    setNewPhrase('');
  };

  const handleRemovePhrase = (index) => {
    const current = transferRules.triggerPhrases || [];
    handleFieldChange('triggerPhrases', current.filter((_, i) => i !== index));
  };

  const transferTypes = [
    { value: 'cold', label: 'Cold Transfer — Immediately dial and bridge caller to destination' },
    { value: 'warm', label: 'Warm Transfer — Bot speaks to human agent first with call summary before bridge' },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <Card>
        <CardHeader
          title="Call Transfer & Human Escalation"
          description="Configure automated escalation rules and phone destinations when callers request a live representative."
        />
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-200">
            <div>
              <span className="text-xs font-bold text-slate-900 block">
                Enable Call Transfer
              </span>
              <p className="text-[11px] text-slate-500">
                Allow the AI agent to bridge or route calls to human team members
              </p>
            </div>
            <input
              type="checkbox"
              checked={transferRules.enabled ?? false}
              onChange={(e) => handleFieldChange('enabled', e.target.checked)}
              disabled={disabled}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
            />
          </div>

          {transferRules.enabled && (
            <div className="space-y-5 animate-in fade-in">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Destination Phone Number (E.164)"
                  placeholder="+15551234567"
                  value={transferRules.transferPhoneNumber || ''}
                  onChange={(e) => handleFieldChange('transferPhoneNumber', e.target.value)}
                  disabled={disabled}
                  leftIcon={PhoneForwarded}
                  helperText="International E.164 format with country code"
                />

                <Select
                  label="Handoff Mode"
                  options={transferTypes}
                  value={transferRules.transferType || 'cold'}
                  onChange={(e) => handleFieldChange('transferType', e.target.value)}
                  disabled={disabled}
                  helperText="How the telephony engine bridges the call"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Spoken Handoff Announcement
                </label>
                <textarea
                  rows={2}
                  value={transferRules.handoffMessage || ''}
                  onChange={(e) => handleFieldChange('handoffMessage', e.target.value)}
                  disabled={disabled}
                  placeholder="e.g. Please hold a moment while I transfer your call to our support desk."
                  className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-colors"
                />
              </div>

              {/* Trigger Phrases */}
              <div className="space-y-3 pt-4 border-t border-slate-100">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Escalation Trigger Phrases
                </h4>
                <p className="text-[11px] text-slate-500">
                  Keywords or intentions that trigger the transfer rule
                </p>

                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g. Speak to human, Talk to representative, Operator"
                    value={newPhrase}
                    onChange={(e) => setNewPhrase(e.target.value)}
                    disabled={disabled}
                    className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={handleAddPhrase}
                    disabled={disabled || !newPhrase.trim()}
                    leftIcon={Plus}
                  >
                    Add Phrase
                  </Button>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  {(transferRules.triggerPhrases || []).map((phrase, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-medium"
                    >
                      <span>&ldquo;{phrase}&rdquo;</span>
                      {!disabled && (
                        <button
                          type="button"
                          onClick={() => handleRemovePhrase(idx)}
                          className="text-indigo-400 hover:text-indigo-900 transition-colors"
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                  {(transferRules.triggerPhrases || []).length === 0 && (
                    <p className="text-[11px] text-slate-400 italic">No specific trigger phrases added.</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default TransferTab;

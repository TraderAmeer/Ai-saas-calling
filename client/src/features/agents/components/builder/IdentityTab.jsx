import React from 'react';
import { User, Building, MessageSquare, Bot } from 'lucide-react';
import Card, { CardHeader, CardContent } from '../../../../components/ui/Card';
import Input from '../../../../components/ui/Input';

export const IdentityTab = ({ values, onChange, disabled }) => {
  const identity = values.identity || {};

  const handleFieldChange = (field, value) => {
    onChange({
      ...values,
      identity: {
        ...identity,
        [field]: value,
      },
    });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <Card>
        <CardHeader
          title="Agent Identity & Core Persona"
          description="Define who this voice agent represents and how it introduces itself upon call connection."
        />
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Role / Title"
              placeholder="e.g. Dental Receptionist, Inbound Lead Qualifier"
              value={identity.role || ''}
              onChange={(e) => handleFieldChange('role', e.target.value)}
              disabled={disabled}
              leftIcon={User}
              helperText="The role the agent adopts in conversation"
            />

            <Input
              label="Company / Brand Name"
              placeholder="e.g. Acme Dental Clinic"
              value={identity.companyName || ''}
              onChange={(e) => handleFieldChange('companyName', e.target.value)}
              disabled={disabled}
              leftIcon={Building}
              helperText="Organization identity announced to callers"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Primary Greeting Message
            </label>
            <textarea
              rows={3}
              value={identity.greeting || ''}
              onChange={(e) => handleFieldChange('greeting', e.target.value)}
              disabled={disabled}
              placeholder="e.g. Hello! Thanks for calling Acme Dental. How can I help you today?"
              className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-colors"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Spoken immediately when a call connects if &apos;Agent speaks first&apos; mode is enabled.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Fallback / Re-Prompt Greeting
            </label>
            <textarea
              rows={2}
              value={identity.fallbackGreeting || ''}
              onChange={(e) => handleFieldChange('fallbackGreeting', e.target.value)}
              disabled={disabled}
              placeholder="e.g. Hello, are you still there? How can I assist you?"
              className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-colors"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Used if the caller remains silent after initial connection.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default IdentityTab;

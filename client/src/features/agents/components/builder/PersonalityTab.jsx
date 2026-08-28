import React from 'react';
import Card, { CardHeader, CardContent } from '../../../../components/ui/Card';
import Select from '../../../../components/ui/Select';

export const PersonalityTab = ({ values, onChange, disabled }) => {
  const personality = values.personality || {};

  const handleFieldChange = (field, value) => {
    onChange({
      ...values,
      personality: {
        ...personality,
        [field]: value,
      },
    });
  };

  const toneOptions = [
    { value: 'friendly', label: 'Friendly — Warm, welcoming, and approachable' },
    { value: 'professional', label: 'Professional — Direct, polished, and courteous' },
    { value: 'empathetic', label: 'Empathetic — Compassionate, listening, and reassuring' },
    { value: 'formal', label: 'Formal — Structured, business-grade, and standard' },
    { value: 'casual', label: 'Casual — Relaxed, conversational, and lighthearted' },
    { value: 'energetic', label: 'Energetic — High-energy, positive, and enthusiastic' },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <Card>
        <CardHeader
          title="Personality & Conversational Style"
          description="Fine-tune how the AI agent expresses emotion, length of speech, and tone during live phone calls."
        />
        <CardContent className="space-y-6">
          <Select
            label="Conversational Tone"
            options={toneOptions}
            value={personality.tone || 'friendly'}
            onChange={(e) => handleFieldChange('tone', e.target.value)}
            disabled={disabled}
            helperText="The baseline vocal and phrasing attitude adopted by the agent"
          />

          {/* Sliders Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-4 border-t border-slate-100">
            {/* Formality */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 uppercase tracking-wider">Formality</span>
                <span className="font-mono font-bold text-indigo-600">{personality.formality ?? 50}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={personality.formality ?? 50}
                onChange={(e) => handleFieldChange('formality', parseInt(e.target.value, 10))}
                disabled={disabled}
                className="w-full accent-indigo-600 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>Casual</span>
                <span>Strictly Formal</span>
              </div>
            </div>

            {/* Empathy */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 uppercase tracking-wider">Empathy</span>
                <span className="font-mono font-bold text-indigo-600">{personality.empathy ?? 75}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={personality.empathy ?? 75}
                onChange={(e) => handleFieldChange('empathy', parseInt(e.target.value, 10))}
                disabled={disabled}
                className="w-full accent-indigo-600 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>Direct / Factual</span>
                <span>Highly Empathetic</span>
              </div>
            </div>

            {/* Verbosity */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 uppercase tracking-wider">Verbosity</span>
                <span className="font-mono font-bold text-indigo-600">{personality.verbosity ?? 40}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={personality.verbosity ?? 40}
                onChange={(e) => handleFieldChange('verbosity', parseInt(e.target.value, 10))}
                disabled={disabled}
                className="w-full accent-indigo-600 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>Concise (Phone-ready)</span>
                <span>Detailed</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default PersonalityTab;

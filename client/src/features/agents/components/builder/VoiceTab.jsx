import React from 'react';
import { Mic, Volume2, Globe } from 'lucide-react';
import Card, { CardHeader, CardContent } from '../../../../components/ui/Card';
import Input from '../../../../components/ui/Input';
import Select from '../../../../components/ui/Select';

export const VoiceTab = ({ values, onChange, disabled }) => {
  const voice = values.voice || {};
  const language = values.language || {};

  const handleVoiceChange = (field, value) => {
    onChange({
      ...values,
      voice: {
        ...voice,
        [field]: value,
      },
    });
  };

  const handleLanguageChange = (field, value) => {
    onChange({
      ...values,
      language: {
        ...language,
        [field]: value,
      },
    });
  };

  const voicePresets = [
    { value: 'rachel-neutral', label: 'Rachel — Professional, clear female voice (Neutral)' },
    { value: 'marcus-deep', label: 'Marcus — Authoritative, deep male voice (Corporate)' },
    { value: 'aria-expressive', label: 'Aria — Expressive, warm female voice (Customer Service)' },
    { value: 'guy-conversational', label: 'Guy — Casual, conversational male voice' },
    { value: 'sonia-receptionist', label: 'Sonia — Polite, patient female voice (Front Desk)' },
    { value: 'custom', label: 'Custom Voice ID' },
  ];

  const languagePresets = [
    { value: 'en-US', label: 'English (United States) — en-US' },
    { value: 'en-GB', label: 'English (United Kingdom) — en-GB' },
    { value: 'en-AU', label: 'English (Australia) — en-AU' },
    { value: 'es-ES', label: 'Spanish (Spain) — es-ES' },
    { value: 'es-MX', label: 'Spanish (Mexico) — es-MX' },
    { value: 'fr-FR', label: 'French (France) — fr-FR' },
    { value: 'de-DE', label: 'German (Germany) — de-DE' },
    { value: 'hi-IN', label: 'Hindi (India) — hi-IN' },
  ];

  const isCustomVoice = !voicePresets.some((p) => p.value === voice.voiceId && p.value !== 'custom');

  return (
    <div className="space-y-6 max-w-4xl">
      <Card>
        <CardHeader
          title="Voice Synthesis & Acoustics"
          description="Select provider-neutral voice aesthetics, language locale, and acoustic pitch and speed."
        />
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Primary Language / Accent"
              options={languagePresets}
              value={language.primary || 'en-US'}
              onChange={(e) => handleLanguageChange('primary', e.target.value)}
              disabled={disabled}
              helperText="BCP-47 locale code for speech synthesis & recognition"
            />

            <Select
              label="Voice Model Preset"
              options={voicePresets}
              value={isCustomVoice ? 'custom' : voice.voiceId || 'rachel-neutral'}
              onChange={(e) => {
                if (e.target.value !== 'custom') {
                  handleVoiceChange('voiceId', e.target.value);
                }
              }}
              disabled={disabled}
              helperText="Canonical acoustic profile mapped to TTS runtime"
            />
          </div>

          {/* Custom Voice ID input if selected */}
          {isCustomVoice && (
            <Input
              label="Custom Voice Identifier"
              placeholder="e.g. 21m00Tcm4TlvDq8ikWAM or azure-en-us-jenny"
              value={voice.voiceId || ''}
              onChange={(e) => handleVoiceChange('voiceId', e.target.value)}
              disabled={disabled}
              leftIcon={Mic}
              helperText="Exact voice identifier mapped in your speech provider"
            />
          )}

          {/* Speed & Pitch Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-slate-100">
            {/* Speed Rate */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 uppercase tracking-wider">
                  Speech Rate / Speed
                </span>
                <span className="font-mono font-bold text-indigo-600">
                  {voice.speed ?? 1.0}x
                </span>
              </div>
              <input
                type="range"
                min="0.5"
                max="2.0"
                step="0.05"
                value={voice.speed ?? 1.0}
                onChange={(e) => handleVoiceChange('speed', parseFloat(e.target.value))}
                disabled={disabled}
                className="w-full accent-indigo-600 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>0.5x (Slow)</span>
                <span>1.0x (Normal)</span>
                <span>2.0x (Fast)</span>
              </div>
            </div>

            {/* Pitch Tuning */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 uppercase tracking-wider">
                  Pitch Adjustment
                </span>
                <span className="font-mono font-bold text-indigo-600">
                  {voice.pitch ?? 0 > 0 ? `+${voice.pitch}` : voice.pitch ?? 0}
                </span>
              </div>
              <input
                type="range"
                min="-20"
                max="20"
                step="1"
                value={voice.pitch ?? 0}
                onChange={(e) => handleVoiceChange('pitch', parseInt(e.target.value, 10))}
                disabled={disabled}
                className="w-full accent-indigo-600 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>-20 (Deeper)</span>
                <span>0 (Default)</span>
                <span>+20 (Higher)</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default VoiceTab;

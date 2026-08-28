import React from 'react';
import { Clock, Calendar, Globe, AlertCircle } from 'lucide-react';
import Card, { CardHeader, CardContent } from '../../../../components/ui/Card';
import Select from '../../../../components/ui/Select';

export const BusinessRulesTab = ({ values, onChange, disabled }) => {
  const businessRules = values.businessRules || {};
  const schedule = businessRules.schedule || {
    monday: { enabled: true, start: '09:00', end: '17:00' },
    tuesday: { enabled: true, start: '09:00', end: '17:00' },
    wednesday: { enabled: true, start: '09:00', end: '17:00' },
    thursday: { enabled: true, start: '09:00', end: '17:00' },
    friday: { enabled: true, start: '09:00', end: '17:00' },
    saturday: { enabled: false, start: '09:00', end: '17:00' },
    sunday: { enabled: false, start: '09:00', end: '17:00' },
  };

  const handleFieldChange = (field, value) => {
    onChange({
      ...values,
      businessRules: {
        ...businessRules,
        [field]: value,
      },
    });
  };

  const handleDayScheduleChange = (day, key, value) => {
    handleFieldChange('schedule', {
      ...schedule,
      [day]: {
        ...(schedule[day] || { enabled: true, start: '09:00', end: '17:00' }),
        [key]: value,
      },
    });
  };

  const timezones = [
    { value: 'UTC', label: 'UTC (Coordinated Universal Time)' },
    { value: 'America/New_York', label: 'America/New_York (Eastern Time - US)' },
    { value: 'America/Chicago', label: 'America/Chicago (Central Time - US)' },
    { value: 'America/Denver', label: 'America/Denver (Mountain Time - US)' },
    { value: 'America/Los_Angeles', label: 'America/Los_Angeles (Pacific Time - US)' },
    { value: 'Europe/London', label: 'Europe/London (GMT/BST)' },
    { value: 'Europe/Paris', label: 'Europe/Paris (CET)' },
    { value: 'Asia/Dubai', label: 'Asia/Dubai (GST)' },
    { value: 'Asia/Kolkata', label: 'Asia/Kolkata (IST)' },
    { value: 'Asia/Singapore', label: 'Asia/Singapore (SGT)' },
    { value: 'Asia/Tokyo', label: 'Asia/Tokyo (JST)' },
    { value: 'Australia/Sydney', label: 'Australia/Sydney (AEST)' },
  ];

  const days = [
    { key: 'monday', label: 'Monday' },
    { key: 'tuesday', label: 'Tuesday' },
    { key: 'wednesday', label: 'Wednesday' },
    { key: 'thursday', label: 'Thursday' },
    { key: 'friday', label: 'Friday' },
    { key: 'saturday', label: 'Saturday' },
    { key: 'sunday', label: 'Sunday' },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <Card>
        <CardHeader
          title="Operating Hours & Timezone Schedule"
          description="Configure weekly availability windows. When outside operating hours, the agent plays the after-hours response."
        />
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Operating Timezone"
              options={timezones}
              value={businessRules.timezone || 'UTC'}
              onChange={(e) => handleFieldChange('timezone', e.target.value)}
              disabled={disabled}
              helperText="IANA timezone for scheduling calculations"
            />

            <div className="flex flex-col justify-center">
              <label className="flex items-center gap-3 cursor-pointer mt-2">
                <input
                  type="checkbox"
                  checked={businessRules.businessHoursOnly ?? false}
                  onChange={(e) => handleFieldChange('businessHoursOnly', e.target.checked)}
                  disabled={disabled}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                />
                <div>
                  <span className="text-xs font-semibold text-slate-800 block">
                    Enforce Business Hours
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Reject or play after-hours message when closed
                  </span>
                </div>
              </label>
            </div>
          </div>

          {/* Schedule Table */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Weekly Operating Windows
            </h4>

            <div className="divide-y divide-slate-100 bg-slate-50/70 rounded-xl border border-slate-200/80 p-3">
              {days.map(({ key, label }) => {
                const dayConfig = schedule[key] || { enabled: false, start: '09:00', end: '17:00' };
                return (
                  <div key={key} className="py-2.5 flex items-center justify-between gap-4">
                    <label className="flex items-center gap-2.5 min-w-[110px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={dayConfig.enabled}
                        onChange={(e) => handleDayScheduleChange(key, 'enabled', e.target.checked)}
                        disabled={disabled}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className={`text-xs font-semibold ${dayConfig.enabled ? 'text-slate-800' : 'text-slate-400'}`}>
                        {label}
                      </span>
                    </label>

                    {dayConfig.enabled ? (
                      <div className="flex items-center gap-2 text-xs">
                        <input
                          type="time"
                          value={dayConfig.start || '09:00'}
                          onChange={(e) => handleDayScheduleChange(key, 'start', e.target.value)}
                          disabled={disabled}
                          className="px-2 py-1 rounded border border-slate-200 text-xs bg-white focus:outline-none focus:border-indigo-500"
                        />
                        <span className="text-slate-400">to</span>
                        <input
                          type="time"
                          value={dayConfig.end || '17:00'}
                          onChange={(e) => handleDayScheduleChange(key, 'end', e.target.value)}
                          disabled={disabled}
                          className="px-2 py-1 rounded border border-slate-200 text-xs bg-white focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400 font-medium pr-8">Closed</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* After Hours Message */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              After-Hours Automated Announcement
            </label>
            <textarea
              rows={2}
              value={businessRules.afterHoursMessage || ''}
              onChange={(e) => handleFieldChange('afterHoursMessage', e.target.value)}
              disabled={disabled}
              placeholder="e.g. Our offices are currently closed. Please leave a message or call back during our normal operating hours."
              className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-colors"
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default BusinessRulesTab;

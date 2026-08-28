import React from 'react';
import { Sparkles, Construction } from 'lucide-react';
import Card, { CardContent } from '../components/ui/Card';
import Badge from '../components/ui/Badge';

export const PlaceholderPage = ({
  title,
  description,
  icon: Icon = Construction,
  phase = 'Phase 3 (Voice & AI Calling)',
  features = [],
}) => {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              {title}
            </h1>
            <Badge variant="primary" size="sm">
              {phase}
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">{description}</p>
        </div>
      </div>

      {/* Main Showcase Card */}
      <Card className="border-dashed border-2 border-indigo-200/80 bg-gradient-to-b from-indigo-50/30 to-white">
        <CardContent className="p-8 sm:p-12 text-center max-w-2xl mx-auto">
          <div className="w-16 h-16 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center mx-auto mb-6 shadow-md shadow-indigo-500/10 border border-indigo-200">
            <Icon className="w-8 h-8" />
          </div>

          <h3 className="text-lg font-bold text-slate-900 mb-2">
            {title} Module Under Construction
          </h3>
          <p className="text-sm text-slate-600 mb-8 leading-relaxed">
            The foundation for tenant authentication, security, and session management is fully operational. Real-time telephony abstractions, LLM orchestration, and RAG pipelines will be implemented in Phase 3.
          </p>

          {features.length > 0 && (
            <div className="text-left bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-indigo-600" />
                Upcoming Capabilities in Next Phase
              </h4>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700">
                {features.map((feat, idx) => (
                  <li key={idx} className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-600" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default PlaceholderPage;

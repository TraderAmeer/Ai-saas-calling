import React from 'react';
import { PhoneIncoming, PhoneMissed, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import Card, { CardHeader, CardContent } from '../../../components/ui/Card';
import Badge from '../../../components/ui/Badge';
import { MOCK_RECENT_CALLS } from '../mockData';

export const RecentCallsCard = () => {
  return (
    <Card>
      <CardHeader
        title="Recent Call Activity"
        description="Latest calls handled by organization voice agents (Phase 2 Preview)"
        action={
          <Link
            to="/app/calls"
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
          >
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        }
      />
      <CardContent className="p-0">
        <div className="divide-y divide-slate-100">
          {MOCK_RECENT_CALLS.map((call) => (
            <div
              key={call.id}
              className="p-4 flex items-center justify-between hover:bg-slate-50/60 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center ${
                    call.status === 'completed'
                      ? 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                      : 'bg-rose-50 text-rose-600 border border-rose-100'
                  }`}
                >
                  {call.status === 'completed' ? (
                    <PhoneIncoming className="w-4 h-4" />
                  ) : (
                    <PhoneMissed className="w-4 h-4" />
                  )}
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-900 leading-tight">
                    {call.agentName}
                  </div>
                  <div className="text-xs text-slate-400 font-mono mt-0.5">
                    {call.caller} • {call.duration}
                  </div>
                </div>
              </div>

              <div className="text-right">
                <Badge
                  variant={call.status === 'completed' ? 'success' : 'danger'}
                  size="sm"
                >
                  {call.outcome}
                </Badge>
                <div className="text-[11px] text-slate-400 mt-1">{call.time}</div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

export default RecentCallsCard;

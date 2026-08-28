import React from 'react';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';
import Card, { CardContent } from '../../../components/ui/Card';

export const MetricCard = ({ title, value, change, isPositive, icon: Icon, label }) => {
  return (
    <Card className="hover:border-slate-300/80 transition-all">
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {title}
          </span>
          {Icon && (
            <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
              <Icon className="w-4 h-4" />
            </div>
          )}
        </div>

        <div className="mt-3 flex items-baseline justify-between">
          <div className="text-2xl font-bold text-slate-900 tracking-tight">
            {value}
          </div>
          {change && (
            <div
              className={`flex items-center text-xs font-semibold ${
                isPositive ? 'text-emerald-600' : 'text-rose-600'
              }`}
            >
              {isPositive ? (
                <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" />
              ) : (
                <ArrowDownRight className="w-3.5 h-3.5 mr-0.5" />
              )}
              <span>{change}</span>
            </div>
          )}
        </div>

        {label && (
          <p className="text-[11px] text-slate-400 mt-1">{label}</p>
        )}
      </CardContent>
    </Card>
  );
};

export default MetricCard;

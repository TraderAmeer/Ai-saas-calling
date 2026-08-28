import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  PhoneCall,
  TrendingUp,
  Clock,
  DollarSign,
  PieChart,
  BarChart2,
  Bot,
  ArrowLeft,
  Calendar,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import Button from '../components/ui/Button';
import Spinner from '../components/ui/Spinner';
import { telephonyApi } from '../features/telephony/api/telephonyApi';

export const CallsDashboardPage = () => {
  const { data: overview, isLoading: overviewLoading } = useQuery({
    queryKey: ['telephony-analytics-overview'],
    queryFn: () => telephonyApi.getAnalyticsOverview(),
  });

  const { data: agentBreakdown = [], isLoading: agentLoading } = useQuery({
    queryKey: ['telephony-analytics-by-agent'],
    queryFn: () => telephonyApi.getAnalyticsByAgent(),
  });

  const stats = overview || {};

  return (
    <div className="p-4 sm:p-8 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to="/app/calls">
            <button
              type="button"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          </Link>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Voice Telephony Analytics</h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Performance KPIs, call volumes, agent utilization, and multi-tier compute costs.
            </p>
          </div>
        </div>

        <Link to="/app/calls">
          <Button variant="secondary" size="sm">
            View Call History
          </Button>
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Volume</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <PhoneCall className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">{stats.totalCalls || 0}</div>
          <div className="text-xs text-slate-400 mt-1">
            {stats.directionBreakdown?.inbound || 0} Inbound • {stats.directionBreakdown?.outbound || 0} Outbound
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Answer Rate</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">{stats.answerRatePercent || 0}%</div>
          <div className="text-xs text-emerald-600 mt-1">{stats.completedCalls || 0} calls completed</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Avg Duration</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">
            {Math.floor((stats.avgDurationSeconds || 0) / 60)}m {(stats.avgDurationSeconds || 0) % 60}s
          </div>
          <div className="text-xs text-slate-400 mt-1">Total {Math.round((stats.totalDurationSeconds || 0) / 60)} billable mins</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Compute Cost</span>
            <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">${(stats.totalCostUsd || 0).toFixed(4)}</div>
          <div className="text-xs text-purple-600 mt-1">PSTN + STT + AI + TTS</div>
        </div>
      </div>

      {/* Breakdown by Agent Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50/50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">Voice Performance by AI Agent</h3>
          </div>
        </div>

        {agentLoading ? (
          <div className="p-8 text-center text-slate-400 text-xs">Loading analytics...</div>
        ) : agentBreakdown.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-xs">No agent call records found yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">AI Agent</th>
                  <th className="py-3 px-4">Total Calls</th>
                  <th className="py-3 px-4">Completed Calls</th>
                  <th className="py-3 px-4">Total Duration</th>
                  <th className="py-3 px-4">Avg Duration</th>
                  <th className="py-3 px-4 text-right">Total Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {agentBreakdown.map((item) => (
                  <tr key={item.agentId} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-slate-900 flex items-center gap-2">
                      <div className="w-6 h-6 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                        <Bot className="w-3.5 h-3.5" />
                      </div>
                      <span>{item.agentName}</span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 font-semibold">{item.totalCalls}</td>
                    <td className="py-3.5 px-4 text-emerald-600 font-medium">{item.completedCalls}</td>
                    <td className="py-3.5 px-4 text-slate-600 font-mono">
                      {Math.floor(item.totalDurationSeconds / 60)}m {item.totalDurationSeconds % 60}s
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 font-mono">
                      {Math.floor(item.avgDurationSeconds / 60)}m {item.avgDurationSeconds % 60}s
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900">
                      ${((item.totalCostCents || 0) / 100).toFixed(4)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default CallsDashboardPage;

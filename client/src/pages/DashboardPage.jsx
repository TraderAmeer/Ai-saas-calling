import React from 'react';
import { useSelector } from 'react-redux';
import { PhoneCall, Bot, CheckCircle2, Clock, Sparkles } from 'lucide-react';
import { selectCurrentUser, selectCurrentOrganization } from '../app/store/slices/authSlice';
import MetricCard from '../features/dashboard/components/MetricCard';
import RecentCallsCard from '../features/dashboard/components/RecentCallsCard';
import QuickActions from '../features/dashboard/components/QuickActions';
import { MOCK_DASHBOARD_STATS } from '../features/dashboard/mockData';
import Badge from '../components/ui/Badge';
import { formatPlan } from '../utils/formatters';

export const DashboardPage = () => {
  const user = useSelector(selectCurrentUser);
  const organization = useSelector(selectCurrentOrganization);

  return (
    <div className="space-y-6">
      {/* Top Banner / Welcome */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 w-80 h-full bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-2xl">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xs font-semibold uppercase tracking-widest text-indigo-400">
              {organization?.name} Workspace
            </span>
            <Badge variant="primary" size="sm" className="bg-indigo-500/20 text-indigo-300 border-indigo-500/30">
              {formatPlan(organization?.plan)}
            </Badge>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Hello, {user?.name || 'Partner'}!
          </h1>
          <p className="text-sm text-slate-300 mt-2 leading-relaxed">
            Welcome to your Vocalis AI voice infrastructure. Monitor ongoing conversations, configure autonomous calling agents, and manage your team from this workspace.
          </p>

          <div className="mt-4 flex items-center gap-2 text-xs text-indigo-300">
            <Sparkles className="w-4 h-4 text-indigo-400" />
            <span>Phase 2 SaaS Foundation is active • Ready for Phase 3 Calling Engine</span>
          </div>
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Calls Handled"
          value={MOCK_DASHBOARD_STATS.callsToday.value}
          change={MOCK_DASHBOARD_STATS.callsToday.change}
          isPositive={MOCK_DASHBOARD_STATS.callsToday.isPositive}
          label={MOCK_DASHBOARD_STATS.callsToday.label}
          icon={PhoneCall}
        />
        <MetricCard
          title="Voice Agents"
          value={MOCK_DASHBOARD_STATS.activeAgents.value}
          change={MOCK_DASHBOARD_STATS.activeAgents.change}
          isPositive={MOCK_DASHBOARD_STATS.activeAgents.isPositive}
          label={MOCK_DASHBOARD_STATS.activeAgents.label}
          icon={Bot}
        />
        <MetricCard
          title="Resolution Rate"
          value={MOCK_DASHBOARD_STATS.successRate.value}
          change={MOCK_DASHBOARD_STATS.successRate.change}
          isPositive={MOCK_DASHBOARD_STATS.successRate.isPositive}
          label={MOCK_DASHBOARD_STATS.successRate.label}
          icon={CheckCircle2}
        />
        <MetricCard
          title="Avg Call Length"
          value={MOCK_DASHBOARD_STATS.avgDuration.value}
          change={MOCK_DASHBOARD_STATS.avgDuration.change}
          isPositive={MOCK_DASHBOARD_STATS.avgDuration.isPositive}
          label={MOCK_DASHBOARD_STATS.avgDuration.label}
          icon={Clock}
        />
      </div>

      {/* Main Grid: Activity & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <RecentCallsCard />
        </div>
        <div>
          <QuickActions />
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;

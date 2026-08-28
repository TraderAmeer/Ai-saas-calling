import React from 'react';
import { useLocation, Link } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';

const routeNames = {
  app: 'Dashboard',
  dashboard: 'Dashboard',
  agents: 'AI Voice Agents',
  calls: 'Call Logs',
  contacts: 'Contacts',
  leads: 'Leads & Pipelines',
  campaigns: 'Outbound Campaigns',
  knowledge: 'Knowledge Base (RAG)',
  analytics: 'Analytics & Insights',
  team: 'Team Members',
  settings: 'Organization Settings',
};

export const Breadcrumbs = () => {
  const location = useLocation();
  const pathnames = location.pathname.split('/').filter((x) => x);

  // If we are at /app or /app/dashboard, show minimal breadcrumb
  if (pathnames.length <= 1) return null;

  return (
    <nav className="flex items-center gap-1.5 text-xs text-slate-500 py-3 px-6 bg-slate-50/50 border-b border-slate-200/60">
      <Link
        to="/app/dashboard"
        className="flex items-center gap-1 hover:text-slate-900 transition-colors"
      >
        <Home className="w-3.5 h-3.5" />
        <span>Vocalis</span>
      </Link>

      {pathnames.slice(1).map((value, index) => {
        const to = `/${pathnames.slice(0, index + 2).join('/')}`;
        const isLast = index === pathnames.length - 2;
        const displayName = routeNames[value] || value.charAt(0).toUpperCase() + value.slice(1);

        return (
          <React.Fragment key={to}>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            {isLast ? (
              <span className="font-semibold text-slate-900">{displayName}</span>
            ) : (
              <Link to={to} className="hover:text-slate-900 transition-colors">
                {displayName}
              </Link>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
};

export default Breadcrumbs;

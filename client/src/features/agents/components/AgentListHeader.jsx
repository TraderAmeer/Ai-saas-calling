import React from 'react';
import { Search, Plus, Bot } from 'lucide-react';
import Button from '../../../components/ui/Button';

export const AgentListHeader = ({
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  onCreateClick,
  canCreate,
}) => {
  const tabs = [
    { value: '', label: 'All Active' },
    { value: 'published', label: 'Published' },
    { value: 'draft', label: 'Drafts' },
    { value: 'archived', label: 'Archived' },
  ];

  return (
    <div className="space-y-4 bg-white p-4 rounded-xl border border-slate-200/80 shadow-card">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Search AI agents by name..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-9 pr-3.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-colors"
          />
        </div>

        {/* CTA */}
        {canCreate && (
          <Button
            size="sm"
            onClick={onCreateClick}
            leftIcon={Plus}
            className="flex-shrink-0"
          >
            Create Voice Agent
          </Button>
        )}
      </div>

      {/* Status Filter Tabs */}
      <div className="flex items-center gap-1 border-t border-slate-100 pt-3">
        {tabs.map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => onStatusFilterChange(tab.value)}
            className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors ${
              statusFilter === tab.value
                ? 'bg-indigo-50 text-indigo-700 border border-indigo-200/60'
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
    </div>
  );
};

export default AgentListHeader;

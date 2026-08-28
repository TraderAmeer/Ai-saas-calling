import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, LayoutDashboard, Bot, PhoneCall, Users, Target, Megaphone, BookOpen, BarChart3, UserCheck, Settings, X } from 'lucide-react';
import { Modal } from './Modal';

export const CommandPalette = ({ isOpen, onClose }) => {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const commands = [
    { name: 'Dashboard', path: '/app/dashboard', icon: LayoutDashboard, category: 'Navigation' },
    { name: 'Team Members', path: '/app/team', icon: UserCheck, category: 'Navigation' },
    { name: 'Organization Settings', path: '/app/settings', icon: Settings, category: 'Navigation' },
    { name: 'AI Voice Agents (Phase 3)', path: '/app/agents', icon: Bot, category: 'AI Voice' },
    { name: 'Call History (Phase 3)', path: '/app/calls', icon: PhoneCall, category: 'AI Voice' },
    { name: 'Contacts (CRM)', path: '/app/contacts', icon: Users, category: 'CRM' },
    { name: 'Leads & Pipelines', path: '/app/leads', icon: Target, category: 'CRM' },
    { name: 'Campaigns', path: '/app/campaigns', icon: Megaphone, category: 'CRM' },
    { name: 'Knowledge Base (RAG)', path: '/app/knowledge', icon: BookOpen, category: 'Intelligence' },
    { name: 'Analytics & Reporting', path: '/app/analytics', icon: BarChart3, category: 'Intelligence' },
  ];

  const filteredCommands = commands.filter((cmd) =>
    cmd.name.toLowerCase().includes(query.toLowerCase()) ||
    cmd.category.toLowerCase().includes(query.toLowerCase())
  );

  const handleSelect = (path) => {
    navigate(path);
    onClose();
    setQuery('');
  };

  // Keyboard shortcut listener (Cmd+K / Ctrl+K)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        if (isOpen) onClose();
        else setQuery('');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-sm flex items-start justify-center pt-20 p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Bar */}
        <div className="flex items-center px-4 border-b border-slate-100">
          <Search className="w-5 h-5 text-slate-400 mr-3 flex-shrink-0" />
          <input
            type="text"
            placeholder="Type a command or search destination..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            className="w-full py-4 text-sm text-slate-900 placeholder-slate-400 focus:outline-none bg-transparent"
          />
          <kbd className="hidden sm:inline-block px-2 py-0.5 text-xs text-slate-400 bg-slate-100 rounded border border-slate-200">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div className="max-h-80 overflow-y-auto p-2">
          {filteredCommands.length > 0 ? (
            <div className="space-y-1">
              {filteredCommands.map((cmd) => {
                const Icon = cmd.icon;
                return (
                  <button
                    key={cmd.path}
                    type="button"
                    onClick={() => handleSelect(cmd.path)}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-left text-sm text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 transition-colors group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-1.5 rounded-md bg-slate-100 text-slate-500 group-hover:bg-indigo-100 group-hover:text-indigo-600 transition-colors">
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="font-medium">{cmd.name}</span>
                    </div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 group-hover:text-indigo-400">
                      {cmd.category}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="py-8 text-center text-sm text-slate-500">
              No results found for &ldquo;{query}&rdquo;
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CommandPalette;

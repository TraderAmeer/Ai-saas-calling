import React from 'react';
import { Link } from 'react-router-dom';
import { Bot, UserPlus, PhoneCall, BookOpen, ArrowRight } from 'lucide-react';
import Card, { CardHeader, CardContent } from '../../../components/ui/Card';

export const QuickActions = () => {
  const actions = [
    {
      title: 'Create AI Voice Agent',
      description: 'Configure prompt, language, and voice model',
      icon: Bot,
      to: '/app/agents',
      tag: 'Phase 3',
    },
    {
      title: 'Invite Team Member',
      description: 'Add colleagues and assign RBAC roles',
      icon: UserPlus,
      to: '/app/team',
      tag: null,
    },
    {
      title: 'Test Live Phone Call',
      description: 'Simulate inbound/outbound voice conversations',
      icon: PhoneCall,
      to: '/app/calls',
      tag: 'Phase 3',
    },
    {
      title: 'Upload Knowledge Base',
      description: 'Connect PDF docs & FAQs for real-time RAG',
      icon: BookOpen,
      to: '/app/knowledge',
      tag: 'Future',
    },
  ];

  return (
    <Card>
      <CardHeader
        title="Quick Actions"
        description="Jump directly to core voice platform workflows"
      />
      <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.title}
              to={action.to}
              className="p-4 rounded-xl border border-slate-200/80 bg-white hover:bg-indigo-50/50 hover:border-indigo-200 transition-all flex items-start gap-3.5 group shadow-subtle"
            >
              <div className="p-2.5 rounded-lg bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors flex-shrink-0">
                <Icon className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900 group-hover:text-indigo-600 transition-colors">
                    {action.title}
                  </span>
                  {action.tag && (
                    <span className="text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                      {action.tag}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                  {action.description}
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all mt-1" />
            </Link>
          );
        })}
      </CardContent>
    </Card>
  );
};

export default QuickActions;

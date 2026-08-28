import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, Copy, Archive, RotateCcw, ArrowRight, Mic, Calendar } from 'lucide-react';
import Card, { CardContent } from '../../../components/ui/Card';
import Badge from '../../../components/ui/Badge';
import Button from '../../../components/ui/Button';
import { formatDate } from '../../../utils/formatters';

export const AgentCard = ({ agent, onDuplicate, onArchive, onRestore, canEdit }) => {
  const navigate = useNavigate();

  const getStatusBadge = (status) => {
    switch (status) {
      case 'published':
        return <Badge variant="success" size="sm">Published</Badge>;
      case 'archived':
        return <Badge variant="neutral" size="sm">Archived</Badge>;
      default:
        return <Badge variant="warning" size="sm">Draft</Badge>;
    }
  };

  const draft = agent.draftConfiguration || {};
  const voice = draft.voice || {};
  const identity = draft.identity || {};

  return (
    <Card className="hover:border-indigo-200 transition-all group flex flex-col justify-between">
      <CardContent className="p-5 space-y-4">
        {/* Top Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shadow-subtle group-hover:bg-indigo-600 group-hover:text-white transition-colors">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 leading-snug line-clamp-1">
                {agent.name}
              </h3>
              <p className="text-xs text-slate-400 line-clamp-1">
                {identity.role || 'Virtual Assistant'}
              </p>
            </div>
          </div>
          {getStatusBadge(agent.status)}
        </div>

        {/* Description */}
        <p className="text-xs text-slate-600 line-clamp-2 min-h-[32px]">
          {agent.description || 'No description provided.'}
        </p>

        {/* Metadata Chips */}
        <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2 text-[11px] text-slate-500">
          <div className="flex items-center gap-1.5 truncate">
            <Mic className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
            <span className="truncate">{voice.voiceName || voice.voiceId || 'Default Voice'}</span>
          </div>

          <div className="flex items-center gap-1.5 truncate">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 flex-shrink-0" />
            <span>
              {agent.activeVersionNumber ? `v${agent.activeVersionNumber} Active` : 'No release'}
            </span>
          </div>
        </div>

        {/* Footer info */}
        <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
          <div className="flex items-center gap-1">
            <Calendar className="w-3 h-3" />
            <span>Updated {formatDate(agent.updatedAt)}</span>
          </div>
        </div>
      </CardContent>

      {/* Action Footer */}
      <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between gap-2 rounded-b-xl">
        <div className="flex items-center gap-1">
          {canEdit && agent.status !== 'archived' && (
            <button
              type="button"
              onClick={() => onDuplicate(agent._id)}
              title="Duplicate Agent"
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors"
            >
              <Copy className="w-4 h-4" />
            </button>
          )}

          {canEdit && agent.status !== 'archived' && (
            <button
              type="button"
              onClick={() => onArchive(agent._id)}
              title="Archive Agent"
              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
            >
              <Archive className="w-4 h-4" />
            </button>
          )}

          {canEdit && agent.status === 'archived' && (
            <button
              type="button"
              onClick={() => onRestore(agent._id)}
              title="Restore Agent"
              className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </div>

        <Button
          size="sm"
          variant={agent.status === 'archived' ? 'secondary' : 'primary'}
          onClick={() => navigate(`/app/agents/${agent._id}`)}
          rightIcon={ArrowRight}
        >
          {agent.status === 'archived' ? 'View' : 'Open Builder'}
        </Button>
      </div>
    </Card>
  );
};

export default AgentCard;

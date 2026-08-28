import React from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, FileText, Layers, Hash, ArrowRight, Trash2 } from 'lucide-react';
import Card, { CardHeader, CardContent } from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import Badge from '../../../components/ui/Badge';

export const KnowledgeBaseCard = ({ knowledgeBase, onDelete, canEdit }) => {
  const navigate = useNavigate();
  const metrics = knowledgeBase.metrics || {};
  const profile = knowledgeBase.embeddingProfile || {};

  return (
    <Card className="hover:border-indigo-200 transition-all flex flex-col justify-between group">
      <CardContent className="p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 text-sm group-hover:text-indigo-600 transition-colors">
                {knowledgeBase.name}
              </h3>
              <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                {knowledgeBase.description || 'No description provided'}
              </p>
            </div>
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-3 gap-2 py-2 border-y border-slate-100 text-center">
          <div className="p-2 rounded-lg bg-slate-50">
            <span className="text-xs font-bold text-slate-800 block">
              {metrics.documentCount || 0}
            </span>
            <span className="text-[10px] text-slate-400 uppercase font-semibold">Docs</span>
          </div>

          <div className="p-2 rounded-lg bg-slate-50">
            <span className="text-xs font-bold text-slate-800 block">
              {metrics.totalChunks || 0}
            </span>
            <span className="text-[10px] text-slate-400 uppercase font-semibold">Chunks</span>
          </div>

          <div className="p-2 rounded-lg bg-slate-50">
            <span className="text-xs font-bold text-slate-800 block">
              {metrics.totalTokens ? `${(metrics.totalTokens / 1000).toFixed(1)}k` : '0'}
            </span>
            <span className="text-[10px] text-slate-400 uppercase font-semibold">Tokens</span>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-400">
          <Badge variant="neutral" size="sm">
            {profile.model || 'text-embedding-3-small'} ({profile.dimensions || 1536}d)
          </Badge>
        </div>
      </CardContent>

      <div className="px-5 py-3 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between rounded-b-xl">
        {canEdit && onDelete ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(knowledgeBase._id);
            }}
            className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors"
            title="Delete Knowledge Base"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        ) : (
          <div />
        )}

        <Button
          size="sm"
          variant="secondary"
          onClick={() => navigate(`/app/knowledge/${knowledgeBase._id}`)}
          rightIcon={ArrowRight}
        >
          Open Hub
        </Button>
      </div>
    </Card>
  );
};

export default KnowledgeBaseCard;

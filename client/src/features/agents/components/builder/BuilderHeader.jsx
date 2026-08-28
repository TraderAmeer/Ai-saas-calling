import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, History, Save, Rocket, AlertCircle, Sparkles } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Badge from '../../../../components/ui/Badge';

export const BuilderHeader = ({
  agent,
  isDirty,
  isSaving,
  isPublishing,
  canEdit,
  onSaveDraft,
  onOpenPublish,
  onOpenHistory,
  onOpenTest,
}) => {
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

  return (
    <div className="bg-white border-b border-slate-200 sticky top-16 z-20 px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
      {/* Left: Back & Title */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate('/app/agents')}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          title="Back to agents list"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base sm:text-lg font-bold text-slate-900 leading-tight truncate max-w-xs sm:max-w-md">
              {agent?.name}
            </h1>
            {getStatusBadge(agent?.status)}
            {agent?.activeVersionNumber && (
              <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-100">
                v{agent.activeVersionNumber} Active
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-500">
            {isDirty ? (
              <span className="text-amber-600 font-semibold flex items-center gap-1 animate-pulse">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                Unsaved draft modifications
              </span>
            ) : (
              <span className="text-slate-400 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Draft is up to date
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-2 self-end sm:self-auto">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onOpenTest}
          leftIcon={Sparkles}
          className="text-indigo-700 bg-indigo-50 border-indigo-200 hover:bg-indigo-100"
        >
          Test Agent
        </Button>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onOpenHistory}
          leftIcon={History}
        >
          Version History
        </Button>

        {canEdit && agent?.status !== 'archived' && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onSaveDraft}
            isLoading={isSaving}
            disabled={!isDirty || isSaving}
            leftIcon={Save}
          >
            Save Draft
          </Button>
        )}

        {canEdit && agent?.status !== 'archived' && (
          <Button
            type="button"
            size="sm"
            onClick={onOpenPublish}
            isLoading={isPublishing}
            leftIcon={Rocket}
          >
            Publish Release
          </Button>
        )}
      </div>
    </div>
  );
};

export default BuilderHeader;

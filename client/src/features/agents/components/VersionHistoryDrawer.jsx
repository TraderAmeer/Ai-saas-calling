import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { History, CheckCircle2, RotateCcw, Calendar, User, Clock, AlertCircle } from 'lucide-react';
import { agentApi } from '../api/agentApi';
import { formatDate } from '../../../utils/formatters';
import { getErrorMessage } from '../../../utils/error';
import Drawer from '../../../components/ui/Drawer';
import Badge from '../../../components/ui/Badge';
import Button from '../../../components/ui/Button';
import Spinner from '../../../components/ui/Spinner';
import ErrorState from '../../../components/ui/ErrorState';

export const VersionHistoryDrawer = ({
  isOpen,
  onClose,
  agentId,
  canEdit,
  onVersionRestored,
}) => {
  const queryClient = useQueryClient();

  const {
    data: versions = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['agent-versions', agentId],
    queryFn: () => agentApi.listVersions(agentId),
    enabled: isOpen && Boolean(agentId),
  });

  const restoreMutation = useMutation({
    mutationFn: (versionId) => agentApi.restoreVersionToDraft(agentId, versionId),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['agent', agentId] });
      if (onVersionRestored) onVersionRestored(data.agent);
      onClose();
    },
  });

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title="Version Release History"
      description="Timeline of immutable published snapshots for this agent."
      width="max-w-lg"
    >
      <div className="space-y-4">
        {isLoading ? (
          <div className="flex justify-center p-12">
            <Spinner size="lg" className="text-indigo-600" />
          </div>
        ) : isError ? (
          <ErrorState message={getErrorMessage(error)} onRetry={refetch} />
        ) : versions.length === 0 ? (
          <div className="p-8 text-center text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
            <History className="w-8 h-8 mx-auto text-slate-400 mb-2" />
            <p className="text-xs font-semibold text-slate-700">No published versions yet</p>
            <p className="text-xs text-slate-400 mt-1">
              Click &quot;Publish Release&quot; in the builder header to create your first frozen snapshot.
            </p>
          </div>
        ) : (
          <div className="relative border-l-2 border-indigo-100 ml-4 space-y-6 py-2">
            {versions.map((ver) => (
              <div key={ver._id} className="relative pl-6">
                {/* Timeline Dot */}
                <div
                  className={`absolute -left-[9px] top-1.5 w-4 h-4 rounded-full border-2 border-white shadow-sm flex items-center justify-center ${
                    ver.status === 'active' ? 'bg-indigo-600 ring-4 ring-indigo-50' : 'bg-slate-300'
                  }`}
                />

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        Version {ver.versionNumber}
                      </span>
                      {ver.status === 'active' ? (
                        <Badge variant="primary" size="sm">Active (Live)</Badge>
                      ) : ver.status === 'archived' ? (
                        <Badge variant="neutral" size="sm">Archived</Badge>
                      ) : (
                        <Badge variant="neutral" size="sm">Superseded</Badge>
                      )}
                    </div>

                    {canEdit && (
                      <Button
                        size="xs"
                        variant="secondary"
                        onClick={() => restoreMutation.mutate(ver._id)}
                        isLoading={restoreMutation.isPending}
                        leftIcon={RotateCcw}
                      >
                        Restore to Draft
                      </Button>
                    )}
                  </div>

                  <p className="text-xs text-slate-600 italic bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    &ldquo;{ver.changeNote || 'No change description'}&rdquo;
                  </p>

                  <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400 pt-1">
                    <div className="flex items-center gap-1 truncate">
                      <User className="w-3 h-3 text-slate-400 flex-shrink-0" />
                      <span className="truncate">{ver.publishedBy?.name || 'Team Member'}</span>
                    </div>

                    <div className="flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-slate-400 flex-shrink-0" />
                      <span>{formatDate(ver.publishedAt || ver.createdAt)}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Drawer>
  );
};

export default VersionHistoryDrawer;

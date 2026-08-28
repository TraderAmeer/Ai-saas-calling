import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { Bot, Plus, Archive, RotateCcw } from 'lucide-react';
import { agentApi } from '../features/agents/api/agentApi';
import { selectCurrentUser } from '../app/store/slices/authSlice';
import { hasPermission } from '../constants/permissions';
import { getErrorMessage } from '../utils/error';
import AgentListHeader from '../features/agents/components/AgentListHeader';
import AgentCard from '../features/agents/components/AgentCard';
import CreateAgentModal from '../features/agents/components/CreateAgentModal';
import Skeleton from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';

export const AgentsPage = () => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [createModalOpen, setCreateModalOpen] = useState(false);

  const queryClient = useQueryClient();
  const currentUser = useSelector(selectCurrentUser);
  const canEdit = hasPermission(currentUser?.role, 'organization.update'); // owner, admin, manager

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['agents', { page, status: statusFilter, search }],
    queryFn: () =>
      agentApi.listAgents({
        page,
        status: statusFilter || undefined,
        search: search || undefined,
      }),
  });

  const duplicateMutation = useMutation({
    mutationFn: (agentId) => agentApi.duplicateAgent(agentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agents'] });
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (agentId) => agentApi.archiveAgent(agentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agents'] });
    },
  });

  const restoreMutation = useMutation({
    mutationFn: (agentId) => agentApi.restoreAgent(agentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agents'] });
    },
  });

  const agents = data?.agents || [];

  return (
    <div className="space-y-6">
      {/* Header with Search & Filter Tabs */}
      <AgentListHeader
        search={search}
        onSearchChange={setSearch}
        statusFilter={statusFilter}
        onStatusFilterChange={(val) => {
          setStatusFilter(val);
          setPage(1);
        }}
        onCreateClick={() => setCreateModalOpen(true)}
        canCreate={canEdit}
      />

      {/* Content Area */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <Skeleton className="h-10 w-10 rounded-xl" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <ErrorState message={getErrorMessage(error)} onRetry={refetch} />
      ) : agents.length === 0 ? (
        <EmptyState
          icon={Bot}
          title={statusFilter === 'archived' ? 'No archived agents' : 'No AI voice agents found'}
          description={
            search || statusFilter
              ? 'No voice agents match your search filter criteria. Try resetting filters.'
              : 'Create your first autonomous AI voice agent to configure personality, speech, and business logic.'
          }
          actionText={canEdit && statusFilter !== 'archived' ? 'Create Voice Agent' : undefined}
          onAction={canEdit ? () => setCreateModalOpen(true) : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {agents.map((agent) => (
            <AgentCard
              key={agent._id}
              agent={agent}
              onDuplicate={(id) => duplicateMutation.mutate(id)}
              onArchive={(id) => archiveMutation.mutate(id)}
              onRestore={(id) => restoreMutation.mutate(id)}
              canEdit={canEdit}
            />
          ))}
        </div>
      )}

      {/* Create Modal */}
      <CreateAgentModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
      />
    </div>
  );
};

export default AgentsPage;

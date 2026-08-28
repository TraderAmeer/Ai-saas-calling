import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { BookOpen, Plus, Search } from 'lucide-react';
import { knowledgeApi } from '../features/knowledge/api/knowledgeApi';
import { selectCurrentUser } from '../app/store/slices/authSlice';
import { hasPermission } from '../constants/permissions';
import { getErrorMessage } from '../utils/error';
import KnowledgeBaseCard from '../features/knowledge/components/KnowledgeBaseCard';
import CreateKnowledgeBaseModal from '../features/knowledge/components/CreateKnowledgeBaseModal';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Skeleton from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';

export const KnowledgePage = () => {
  const [search, setSearch] = useState('');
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
    queryKey: ['knowledge-bases', { page, search }],
    queryFn: () => knowledgeApi.listKnowledgeBases({ page, search: search || undefined }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => knowledgeApi.deleteKnowledgeBase(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['knowledge-bases'] });
    },
  });

  const knowledgeBases = data?.knowledgeBases || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Knowledge Bases & Grounding
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage business documents, policies, and vector indexes that empower AI agents with factual knowledge.
          </p>
        </div>

        {canEdit && (
          <Button onClick={() => setCreateModalOpen(true)} leftIcon={Plus}>
            New Knowledge Base
          </Button>
        )}
      </div>

      {/* Search Input */}
      <div className="max-w-md">
        <Input
          placeholder="Search knowledge bases..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          leftIcon={Search}
        />
      </div>

      {/* Content */}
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
      ) : knowledgeBases.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No Knowledge Bases Found"
          description={
            search
              ? 'No knowledge bases matched your search. Try resetting filters.'
              : 'Create a knowledge base to upload business documents, PDFs, and FAQs for your AI voice agents.'
          }
          actionText={canEdit ? 'New Knowledge Base' : undefined}
          onAction={canEdit ? () => setCreateModalOpen(true) : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {knowledgeBases.map((kb) => (
            <KnowledgeBaseCard
              key={kb._id}
              knowledgeBase={kb}
              onDelete={(id) => deleteMutation.mutate(id)}
              canEdit={canEdit}
            />
          ))}
        </div>
      )}

      {/* Create Modal */}
      <CreateKnowledgeBaseModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
      />
    </div>
  );
};

export default KnowledgePage;

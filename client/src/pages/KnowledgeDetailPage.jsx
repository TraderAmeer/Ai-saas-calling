import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import {
  ArrowLeft,
  BookOpen,
  FileText,
  Upload,
  Plus,
  Search,
  RotateCcw,
  Sparkles,
  Layers,
  CheckCircle2,
} from 'lucide-react';
import { knowledgeApi } from '../features/knowledge/api/knowledgeApi';
import { selectCurrentUser } from '../app/store/slices/authSlice';
import { hasPermission } from '../constants/permissions';
import { getErrorMessage } from '../utils/error';
import DocumentTable from '../features/knowledge/components/DocumentTable';
import DocumentUploadModal from '../features/knowledge/components/DocumentUploadModal';
import RawTextModal from '../features/knowledge/components/RawTextModal';
import ChunkInspectorDrawer from '../features/knowledge/components/ChunkInspectorDrawer';
import RetrievalPlayground from '../features/knowledge/components/RetrievalPlayground';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';

export const KnowledgeDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const currentUser = useSelector(selectCurrentUser);
  const canEdit = hasPermission(currentUser?.role, 'organization.update');

  const [activeTab, setActiveTab] = useState('documents');
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [rawTextModalOpen, setRawTextModalOpen] = useState(false);
  const [inspectingDoc, setInspectingDoc] = useState(null);
  const [notification, setNotification] = useState(null);

  // 1. Fetch Knowledge Base Details
  const {
    data: kb,
    isLoading: kbLoading,
    isError: kbIsError,
    error: kbError,
    refetch: refetchKb,
  } = useQuery({
    queryKey: ['knowledge-base', id],
    queryFn: () => knowledgeApi.getKnowledgeBaseById(id),
  });

  // 2. Fetch Documents with smart polling if any document is processing
  const {
    data: docsData,
    isLoading: docsLoading,
    isError: docsIsError,
    error: docsError,
    refetch: refetchDocs,
  } = useQuery({
    queryKey: ['documents', id],
    queryFn: () => knowledgeApi.listDocuments(id, { limit: 100 }),
    refetchInterval: (query) => {
      const docs = query.state.data?.documents || [];
      const hasProcessing = docs.some((d) =>
        ['pending', 'extracting', 'chunking', 'embedding'].includes(d.status)
      );
      return hasProcessing ? 3000 : false;
    },
  });

  // Reconcile Mutation
  const reconcileMutation = useMutation({
    mutationFn: () => knowledgeApi.reconcileKnowledgeBase(id),
    onSuccess: (updatedKb) => {
      queryClient.setQueryData(['knowledge-base', id], updatedKb);
      setNotification({ type: 'success', message: 'Metrics successfully reconciled from database' });
      setTimeout(() => setNotification(null), 4000);
    },
  });

  // Retry Mutation
  const retryMutation = useMutation({
    mutationFn: (docId) => knowledgeApi.retryDocument(id, docId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents', id] });
    },
  });

  // Delete Document Mutation
  const deleteDocMutation = useMutation({
    mutationFn: (docId) => knowledgeApi.deleteDocument(id, docId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents', id] });
      queryClient.invalidateQueries({ queryKey: ['knowledge-base', id] });
    },
  });

  if (kbLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Spinner size="lg" className="text-indigo-600" />
      </div>
    );
  }

  if (kbIsError) {
    return <ErrorState message={getErrorMessage(kbError)} onRetry={refetchKb} />;
  }

  const documents = docsData?.documents || [];
  const metrics = kb?.metrics || {};

  return (
    <div className="space-y-6">
      {/* Top Navigation Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => navigate('/app/knowledge')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Knowledge Bases
          </button>
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold text-slate-900">{kb.name}</h1>
            <Badge variant="neutral" size="sm">
              {kb.embeddingProfile?.model || 'text-embedding-3-small'}
            </Badge>
          </div>
          <p className="text-xs text-slate-500 max-w-2xl">
            {kb.description || 'Manage documents and test semantic retrieval queries.'}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {canEdit && (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => reconcileMutation.mutate()}
                isLoading={reconcileMutation.isPending}
                leftIcon={RotateCcw}
                title="Recalculate document and chunk counts directly from database"
              >
                Reconcile Stats
              </Button>

              <Button
                variant="secondary"
                size="sm"
                onClick={() => setRawTextModalOpen(true)}
                leftIcon={Plus}
              >
                Add Snippet
              </Button>

              <Button
                size="sm"
                onClick={() => setUploadModalOpen(true)}
                leftIcon={Upload}
              >
                Upload File
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Notification */}
      {notification && (
        <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-medium flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{notification.message}</span>
        </div>
      )}

      {/* Metrics Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <span className="text-lg font-bold text-slate-900 block">
              {metrics.documentCount || 0}
            </span>
            <span className="text-xs text-slate-400">Indexed Documents</span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <span className="text-lg font-bold text-slate-900 block">
              {metrics.totalChunks || 0}
            </span>
            <span className="text-xs text-slate-400">Vector Chunks</span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <span className="text-lg font-bold text-slate-900 block">
              {metrics.totalTokens ? `${(metrics.totalTokens / 1000).toFixed(1)}k` : '0'}
            </span>
            <span className="text-xs text-slate-400">Total Tokens</span>
          </div>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('documents')}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'documents'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <FileText className="w-4 h-4" />
          Documents ({documents.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('playground')}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'playground'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Search className="w-4 h-4" />
          Semantic Retrieval Tester
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'documents' ? (
        docsLoading ? (
          <div className="py-12 flex items-center justify-center">
            <Spinner size="lg" className="text-indigo-600" />
          </div>
        ) : docsIsError ? (
          <ErrorState message={getErrorMessage(docsError)} onRetry={refetchDocs} />
        ) : documents.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No Documents in Knowledge Base"
            description="Upload PDF, DOCX, TXT, or Markdown documents to allow AI agents to reference your business knowledge."
            actionText={canEdit ? 'Upload Document' : undefined}
            onAction={canEdit ? () => setUploadModalOpen(true) : undefined}
          />
        ) : (
          <DocumentTable
            documents={documents}
            onInspectChunks={(doc) => setInspectingDoc(doc)}
            onRetry={(docId) => retryMutation.mutate(docId)}
            onDelete={(docId) => deleteDocMutation.mutate(docId)}
            canEdit={canEdit}
          />
        )
      ) : (
        <RetrievalPlayground knowledgeBaseId={id} />
      )}

      {/* Modals & Drawers */}
      <DocumentUploadModal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        knowledgeBaseId={id}
      />

      <RawTextModal
        isOpen={rawTextModalOpen}
        onClose={() => setRawTextModalOpen(false)}
        knowledgeBaseId={id}
      />

      <ChunkInspectorDrawer
        isOpen={Boolean(inspectingDoc)}
        onClose={() => setInspectingDoc(null)}
        knowledgeBaseId={id}
        document={inspectingDoc}
      />
    </div>
  );
};

export default KnowledgeDetailPage;

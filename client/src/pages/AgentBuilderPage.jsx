import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import {
  User,
  Sparkles,
  FileText,
  Volume2,
  PhoneCall,
  Clock,
  PhoneForwarded,
  Wrench,
  Eye,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { agentApi } from '../features/agents/api/agentApi';
import { selectCurrentUser } from '../app/store/slices/authSlice';
import { hasPermission } from '../constants/permissions';
import { getErrorMessage } from '../utils/error';
import BuilderHeader from '../features/agents/components/builder/BuilderHeader';
import IdentityTab from '../features/agents/components/builder/IdentityTab';
import PersonalityTab from '../features/agents/components/builder/PersonalityTab';
import InstructionsTab from '../features/agents/components/builder/InstructionsTab';
import ConversationTab from '../features/agents/components/builder/ConversationTab';
import VoiceTab from '../features/agents/components/builder/VoiceTab';
import BusinessRulesTab from '../features/agents/components/builder/BusinessRulesTab';
import TransferTab from '../features/agents/components/builder/TransferTab';
import ToolsTab from '../features/agents/components/builder/ToolsTab';
import PreviewPlayground from '../features/agents/components/builder/PreviewPlayground';
import PublishModal from '../features/agents/components/PublishModal';
import VersionHistoryDrawer from '../features/agents/components/VersionHistoryDrawer';
import AgentTestDrawer from '../features/conversation/components/AgentTestDrawer';
import Spinner from '../components/ui/Spinner';
import ErrorState from '../components/ui/ErrorState';

export const AgentBuilderPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const currentUser = useSelector(selectCurrentUser);
  const canEdit = hasPermission(currentUser?.role, 'organization.update');

  const [activeTab, setActiveTab] = useState('identity');
  const [draftState, setDraftState] = useState(null);
  const [initialDraftJson, setInitialDraftJson] = useState('');
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [historyDrawerOpen, setHistoryDrawerOpen] = useState(false);
  const [testDrawerOpen, setTestDrawerOpen] = useState(false);
  const [notification, setNotification] = useState(null);

  const {
    data: agent,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['agent', id],
    queryFn: () => agentApi.getAgentById(id),
  });

  useEffect(() => {
    if (agent && agent.draftConfiguration) {
      setDraftState(agent.draftConfiguration);
      setInitialDraftJson(JSON.stringify(agent.draftConfiguration));
    }
  }, [agent]);

  const isDirty = draftState && initialDraftJson && JSON.stringify(draftState) !== initialDraftJson;

  const saveDraftMutation = useMutation({
    mutationFn: (config) =>
      agentApi.updateAgentDraft(id, {
        draftConfiguration: config,
      }),
    onSuccess: (updatedAgent) => {
      queryClient.setQueryData(['agent', id], updatedAgent);
      setDraftState(updatedAgent.draftConfiguration);
      setInitialDraftJson(JSON.stringify(updatedAgent.draftConfiguration));
      setNotification({ type: 'success', message: 'Draft configuration saved successfully' });
      setTimeout(() => setNotification(null), 4000);
    },
    onError: (err) => {
      setNotification({ type: 'error', message: getErrorMessage(err) });
    },
  });

  const publishMutation = useMutation({
    mutationFn: (changeNote) => agentApi.publishAgent(id, { changeNote }),
    onSuccess: (data) => {
      queryClient.setQueryData(['agent', id], data.agent);
      queryClient.invalidateQueries({ queryKey: ['agents'] });
      setDraftState(data.agent.draftConfiguration);
      setInitialDraftJson(JSON.stringify(data.agent.draftConfiguration));
      setNotification({
        type: 'success',
        message: `Version ${data.version.versionNumber} successfully published and activated for calls!`,
      });
      setTimeout(() => setNotification(null), 5000);
    },
  });

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Spinner size="lg" className="text-indigo-600" />
      </div>
    );
  }

  if (isError) {
    return <ErrorState message={getErrorMessage(error)} onRetry={refetch} />;
  }

  const tabs = [
    { id: 'identity', label: 'Identity & Persona', icon: User },
    { id: 'personality', label: 'Personality & Tone', icon: Sparkles },
    { id: 'instructions', label: 'Instructions & Prompt', icon: FileText },
    { id: 'voice', label: 'Voice & Acoustics', icon: Volume2 },
    { id: 'conversation', label: 'Conversation Rules', icon: PhoneCall },
    { id: 'businessRules', label: 'Operating Hours', icon: Clock },
    { id: 'transfer', label: 'Call Transfer', icon: PhoneForwarded },
    { id: 'tools', label: 'AI Function Tools', icon: Wrench },
    { id: 'playground', label: 'Preview & Test', icon: Eye },
  ];

  return (
    <div className="-mx-4 sm:-mx-6 -my-6 space-y-0">
      {/* Top Sticky Header */}
      <BuilderHeader
        agent={agent}
        isDirty={Boolean(isDirty)}
        isSaving={saveDraftMutation.isPending}
        isPublishing={publishMutation.isPending}
        canEdit={canEdit}
        onSaveDraft={() => saveDraftMutation.mutate(draftState)}
        onOpenPublish={() => setPublishModalOpen(true)}
        onOpenHistory={() => setHistoryDrawerOpen(true)}
        onOpenTest={() => setTestDrawerOpen(true)}
      />

      {/* Main Builder Container */}
      <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
        {/* Notification Banner */}
        {notification && (
          <div
            className={`p-3.5 rounded-xl border text-xs font-medium flex items-center gap-2 animate-in fade-in ${
              notification.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {notification.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
        )}

        {/* Tab Navigation Pill Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-slate-200/80 scrollbar-none">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/20'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Panels */}
        {draftState && (
          <div className="pt-2">
            {activeTab === 'identity' && (
              <IdentityTab
                values={draftState}
                onChange={setDraftState}
                disabled={!canEdit || agent?.status === 'archived'}
              />
            )}

            {activeTab === 'personality' && (
              <PersonalityTab
                values={draftState}
                onChange={setDraftState}
                disabled={!canEdit || agent?.status === 'archived'}
              />
            )}

            {activeTab === 'instructions' && (
              <InstructionsTab
                values={draftState}
                onChange={setDraftState}
                disabled={!canEdit || agent?.status === 'archived'}
              />
            )}

            {activeTab === 'voice' && (
              <VoiceTab
                values={draftState}
                onChange={setDraftState}
                disabled={!canEdit || agent?.status === 'archived'}
              />
            )}

            {activeTab === 'conversation' && (
              <ConversationTab
                values={draftState}
                onChange={setDraftState}
                disabled={!canEdit || agent?.status === 'archived'}
              />
            )}

            {activeTab === 'businessRules' && (
              <BusinessRulesTab
                values={draftState}
                onChange={setDraftState}
                disabled={!canEdit || agent?.status === 'archived'}
              />
            )}

            {activeTab === 'transfer' && (
              <TransferTab
                values={draftState}
                onChange={setDraftState}
                disabled={!canEdit || agent?.status === 'archived'}
              />
            )}

            {activeTab === 'tools' && (
              <ToolsTab
                values={draftState}
                onChange={setDraftState}
                disabled={!canEdit || agent?.status === 'archived'}
              />
            )}

            {activeTab === 'playground' && (
              <PreviewPlayground
                agent={agent}
                values={draftState}
              />
            )}
          </div>
        )}
      </div>

      {/* Publish Release Modal */}
      <PublishModal
        isOpen={publishModalOpen}
        onClose={() => setPublishModalOpen(false)}
        agent={agent}
        onConfirmPublish={(changeNote) => publishMutation.mutateAsync(changeNote)}
        isPending={publishMutation.isPending}
      />

      {/* Version History Drawer */}
      <VersionHistoryDrawer
        isOpen={historyDrawerOpen}
        onClose={() => setHistoryDrawerOpen(false)}
        agentId={id}
        canEdit={canEdit}
        onVersionRestored={(restoredAgent) => {
          queryClient.setQueryData(['agent', id], restoredAgent);
          setDraftState(restoredAgent.draftConfiguration);
          setInitialDraftJson(JSON.stringify(restoredAgent.draftConfiguration));
          setNotification({
            type: 'success',
            message: 'Version snapshot successfully restored to draft canvas',
          });
        }}
      />

      {/* Interactive AI Runtime Sandbox Drawer */}
      <AgentTestDrawer
        isOpen={testDrawerOpen}
        onClose={() => setTestDrawerOpen(false)}
        agent={agent}
        activeVersion={agent?.activeVersionId}
      />
    </div>
  );
};

export default AgentBuilderPage;

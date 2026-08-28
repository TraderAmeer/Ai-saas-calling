import React, { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Bot, PhoneCall, Users, Target, Megaphone, BookOpen, BarChart3 } from 'lucide-react';
import PublicRoute from './PublicRoute';
import ProtectedRoute from './ProtectedRoute';
import AuthLayout from '../../components/layout/AuthLayout';
import AppLayout from '../../components/layout/AppLayout';
import Spinner from '../../components/ui/Spinner';

// Route-level code splitting with lazy loading
const LoginPage = lazy(() => import('../../pages/LoginPage'));
const RegisterPage = lazy(() => import('../../pages/RegisterPage'));
const DashboardPage = lazy(() => import('../../pages/DashboardPage'));
const AgentsPage = lazy(() => import('../../pages/AgentsPage'));
const AgentBuilderPage = lazy(() => import('../../pages/AgentBuilderPage'));
const VoicePlaygroundPage = lazy(() => import('../../pages/VoicePlaygroundPage'));
const CallsPage = lazy(() => import('../../pages/CallsPage'));
const CallDetailPage = lazy(() => import('../../pages/CallDetailPage'));
const PhoneNumbersPage = lazy(() => import('../../pages/PhoneNumbersPage'));
const LiveCallMonitor = lazy(() => import('../../pages/LiveCallMonitor'));
const CallsDashboardPage = lazy(() => import('../../pages/CallsDashboardPage'));
const KnowledgePage = lazy(() => import('../../pages/KnowledgePage'));
const KnowledgeDetailPage = lazy(() => import('../../pages/KnowledgeDetailPage'));
const ModelsPage = lazy(() => import('../../pages/ModelsPage'));
const FineTuningPage = lazy(() => import('../../pages/FineTuningPage'));
const BenchmarkPage = lazy(() => import('../../pages/BenchmarkPage'));
const LeadsPage = lazy(() => import('../../pages/LeadsPage'));
const TeamPage = lazy(() => import('../../pages/TeamPage'));
const SettingsPage = lazy(() => import('../../pages/SettingsPage'));
const PlaceholderPage = lazy(() => import('../../pages/PlaceholderPage'));
const LandingPage = lazy(() => import('../../pages/LandingPage'));
const NotFoundPage = lazy(() => import('../../pages/NotFoundPage'));

const PageFallback = () => (
  <div className="flex items-center justify-center p-16">
    <Spinner size="lg" className="text-indigo-600" />
  </div>
);

export const AppRouter = () => {
  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        {/* Public Landing & Marketing Pages */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/pricing" element={<LandingPage />} />

        {/* Public Authentication Routes */}
        <Route
          element={
            <PublicRoute>
              <AuthLayout />
            </PublicRoute>
          }
        >
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        {/* Protected SaaS Application Routes */}
        <Route
          path="/app"
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/app/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="voice-playground" element={<VoicePlaygroundPage />} />

          {/* AI Voice Calling Agents (Phase 3 Full Builder) */}
          <Route path="agents" element={<AgentsPage />} />
          <Route path="agents/:id" element={<AgentBuilderPage />} />
          {/* AI Voice Calling & Telephony Engine (Phase 6) */}
          <Route path="calls" element={<CallsPage />} />
          <Route path="calls/dashboard" element={<CallsDashboardPage />} />
          <Route path="calls/numbers" element={<PhoneNumbersPage />} />
          <Route path="calls/monitor" element={<LiveCallMonitor />} />
          <Route path="calls/:id" element={<CallDetailPage />} />

          {/* CRM Modules (Future) */}
          <Route
            path="contacts"
            element={
              <PlaceholderPage
                title="Contacts"
                description="Manage customer directory, custom CRM attributes, and conversation histories."
                icon={Users}
                phase="Future Module (CRM & Data)"
                features={[
                  'Multi-field Contact Enrichment',
                  'CSV / CRM Bulk Import & Sync',
                  'Call History per Customer',
                  'Custom Metadata & Tags',
                ]}
              />
            }
          />
          <Route path="leads" element={<LeadsPage />} />
          <Route
            path="campaigns"
            element={
              <PlaceholderPage
                title="Outbound Campaigns"
                description="Execute automated high-throughput outbound voice campaigns with smart retry logic."
                icon={Megaphone}
                phase="Future Module (Outreach Engine)"
                features={[
                  'Predictive & Progressive Dialing',
                  'Timezone-aware Call Scheduling',
                  'Voicemail Detection (AMD)',
                  'Campaign Performance Tracking',
                ]}
              />
            }
          />

          {/* Intelligence Modules (Phase 4 Knowledge & RAG, Phase 7 Self-Hosted Models, Phase 8 Benchmarks) */}
          <Route path="knowledge" element={<KnowledgePage />} />
          <Route path="knowledge/:id" element={<KnowledgeDetailPage />} />
          <Route path="models" element={<ModelsPage />} />
          <Route path="models/fine-tune" element={<FineTuningPage />} />
          <Route path="benchmarks" element={<BenchmarkPage />} />
          <Route
            path="analytics"
            element={
              <PlaceholderPage
                title="Analytics & Insights"
                description="Comprehensive call metrics, telephony costs, AI token usage, and conversion intelligence."
                icon={BarChart3}
                phase="Future Module (Analytics & Cost)"
                features={[
                  'Cost per Call & Token Metering',
                  'Latency Breakdown by Provider',
                  'Agent Resolution Benchmarks',
                  'Custom CSV & PDF Reports',
                ]}
              />
            }
          />

          {/* Organization & Team Management (Active Phase 1 Integration) */}
          <Route
            path="team"
            element={
              <ProtectedRoute allowedRoles={['owner', 'admin', 'manager']}>
                <TeamPage />
              </ProtectedRoute>
            }
          />
          <Route path="settings" element={<SettingsPage />} />
        </Route>

        {/* 404 Catch-All */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
};

export default AppRouter;

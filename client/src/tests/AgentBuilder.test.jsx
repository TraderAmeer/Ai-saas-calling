import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { configureStore } from '@reduxjs/toolkit';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import authReducer from '../app/store/slices/authSlice';
import AgentsPage from '../pages/AgentsPage';
import AgentBuilderPage from '../pages/AgentBuilderPage';
import { agentApi } from '../features/agents/api/agentApi';

vi.mock('../features/agents/api/agentApi', () => ({
  agentApi: {
    listAgents: vi.fn(),
    getAgentById: vi.fn(),
    createAgent: vi.fn(),
    updateAgentDraft: vi.fn(),
    publishAgent: vi.fn(),
    duplicateAgent: vi.fn(),
    archiveAgent: vi.fn(),
    restoreAgent: vi.fn(),
    listVersions: vi.fn(),
    restoreVersionToDraft: vi.fn(),
  },
}));

const renderWithProviders = (ui, initialEntries = ['/app/agents']) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  const store = configureStore({
    reducer: {
      auth: authReducer,
    },
    preloadedState: {
      auth: {
        user: { _id: 'u1', name: 'Alice Owner', role: 'owner' },
        organization: { _id: 'org1', name: 'Acme Corp' },
        isAuthenticated: true,
        isInitialized: true,
      },
    },
  });

  return render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={initialEntries}>
          <Routes>
            <Route path="/app/agents" element={ui} />
            <Route path="/app/agents/:id" element={<AgentBuilderPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>
  );
};

describe('AI Agent Builder Frontend', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('AgentsPage (List View)', () => {
    it('renders agent cards with status and version indicators', async () => {
      agentApi.listAgents.mockResolvedValueOnce({
        agents: [
          {
            _id: 'agent-1',
            name: 'Customer Support Bot',
            description: 'Handles support requests',
            status: 'published',
            activeVersionNumber: 2,
            updatedAt: new Date().toISOString(),
            draftConfiguration: {
              identity: { role: 'Support Agent' },
              voice: { voiceName: 'Rachel (Neutral)' },
            },
          },
        ],
        pagination: { total: 1, page: 1, limit: 10, totalPages: 1 },
      });

      renderWithProviders(<AgentsPage />);

      await waitFor(() => {
        expect(screen.getByText('Customer Support Bot')).toBeInTheDocument();
        expect(screen.getAllByText('Published').length).toBeGreaterThanOrEqual(1);
        expect(screen.getByText('v2 Active')).toBeInTheDocument();
        expect(screen.getByText('Create Voice Agent')).toBeInTheDocument();
      });
    });

    it('opens create modal when clicking Create Voice Agent', async () => {
      agentApi.listAgents.mockResolvedValueOnce({
        agents: [],
        pagination: { total: 0, page: 1, limit: 10, totalPages: 1 },
      });

      renderWithProviders(<AgentsPage />);

      await waitFor(() => {
        expect(screen.getByText('Create Voice Agent')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText('Create Voice Agent'));

      await waitFor(() => {
        expect(screen.getByText('Create New AI Voice Agent')).toBeInTheDocument();
        expect(screen.getByLabelText(/agent name/i)).toBeInTheDocument();
      });
    });
  });

  describe('AgentBuilderPage (Workspace)', () => {
    const mockAgent = {
      _id: 'agent-100',
      name: 'Sales Qualifier',
      status: 'draft',
      versionCounter: 0,
      activeVersionNumber: null,
      draftConfiguration: {
        identity: {
          role: 'Lead Qualifier',
          companyName: 'Acme Corp',
          greeting: 'Hello, thanks for calling Acme!',
        },
        personality: {
          tone: 'friendly',
          formality: 50,
          empathy: 80,
          verbosity: 40,
        },
        instructions: {
          systemPrompt: 'You are an autonomous sales qualifying agent.',
          guardrails: ['Do not give pricing discounts'],
        },
        conversation: {
          greetingMode: 'agent_speaks_first',
          silenceTimeoutSeconds: 5,
        },
        voice: {
          voiceId: 'rachel-neutral',
          voiceName: 'Rachel — Professional',
          speed: 1.0,
        },
        businessRules: {
          timezone: 'UTC',
          businessHoursOnly: false,
        },
        transferRules: {
          enabled: false,
        },
        tools: [],
      },
    };

    it('renders builder header and tabs for active agent', async () => {
      agentApi.getAgentById.mockResolvedValueOnce(mockAgent);

      renderWithProviders(<AgentBuilderPage />, ['/app/agents/agent-100']);

      await waitFor(() => {
        expect(screen.getByText('Sales Qualifier')).toBeInTheDocument();
        expect(screen.getByText('Identity & Persona')).toBeInTheDocument();
        expect(screen.getByText('Instructions & Prompt')).toBeInTheDocument();
        expect(screen.getByText('Voice & Acoustics')).toBeInTheDocument();
        expect(screen.getByText('Preview & Test')).toBeInTheDocument();
      });
    });

    it('enables Save Draft when form values are edited', async () => {
      agentApi.getAgentById.mockResolvedValueOnce(mockAgent);

      renderWithProviders(<AgentBuilderPage />, ['/app/agents/agent-100']);

      await waitFor(() => {
        expect(screen.getByLabelText(/role \/ title/i)).toBeInTheDocument();
      });

      const roleInput = screen.getByLabelText(/role \/ title/i);
      fireEvent.change(roleInput, { target: { value: 'Senior Lead Qualifier' } });

      await waitFor(() => {
        expect(screen.getByText(/unsaved draft modifications/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /save draft/i })).toBeEnabled();
      });
    });

    it('renders preview playground with variable substitution', async () => {
      agentApi.getAgentById.mockResolvedValueOnce(mockAgent);

      renderWithProviders(<AgentBuilderPage />, ['/app/agents/agent-100']);

      await waitFor(() => {
        expect(screen.getByText('Preview & Test')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText('Preview & Test'));

      await waitFor(() => {
        expect(screen.getByText('Rendered Spoken Greeting')).toBeInTheDocument();
        expect(screen.getByText(/Hello, thanks for calling Acme!/)).toBeInTheDocument();
      });
    });
  });
});

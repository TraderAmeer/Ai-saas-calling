import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import AgentTestDrawer from '../features/conversation/components/AgentTestDrawer';
import { conversationApi } from '../features/conversation/api/conversationApi';

vi.mock('../features/conversation/api/conversationApi', () => ({
  conversationApi: {
    createSession: vi.fn(),
    submitMessage: vi.fn(),
    getSessionHistory: vi.fn(),
  },
}));

describe('Phase 5: AgentTestDrawer AI Sandbox', () => {
  const mockAgent = {
    _id: 'agent-100',
    name: 'Customer Support Bot',
    status: 'published',
  };

  const mockVersion = {
    _id: 'ver-1',
    versionNumber: 1,
    name: 'Customer Support Bot v1',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('initializes conversation session and renders greeting message upon opening', async () => {
    conversationApi.createSession.mockResolvedValueOnce({
      session: {
        _id: 'sess-1',
        agentId: 'agent-100',
        agentVersionId: 'ver-1',
        status: 'active',
        activeProvider: 'openai',
        activeModel: 'gpt-4o',
        metrics: { turnCount: 1, totalTokens: 45, estimatedCostUsdCents: 0.05 },
      },
      greetingMessage: {
        _id: 'msg-1',
        role: 'assistant',
        content: 'Hello! How can I assist you with your booking today?',
        sequenceNumber: 1,
      },
    });

    render(
      <AgentTestDrawer
        isOpen={true}
        onClose={vi.fn()}
        agent={mockAgent}
        activeVersion={mockVersion}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Customer Support Bot')).toBeInTheDocument();
      expect(screen.getByText('v1 Published')).toBeInTheDocument();
      expect(screen.getByText('Hello! How can I assist you with your booking today?')).toBeInTheDocument();
      expect(screen.getByText('Seq #1')).toBeInTheDocument();
    });
  });

  it('submits user message and renders assistant turn with tool call and citations', async () => {
    conversationApi.createSession.mockResolvedValueOnce({
      session: {
        _id: 'sess-2',
        agentId: 'agent-100',
        agentVersionId: 'ver-1',
        status: 'active',
        activeProvider: 'openai',
        activeModel: 'gpt-4o',
        metrics: { turnCount: 1, totalTokens: 50, estimatedCostUsdCents: 0.1 },
      },
      greetingMessage: null,
    });

    conversationApi.submitMessage.mockResolvedValueOnce({
      turnId: 'turn-2',
      userMessage: {
        _id: 'msg-user-1',
        role: 'user',
        content: 'What are your dental clinic hours?',
        sequenceNumber: 1,
      },
      assistantMessage: {
        _id: 'msg-asst-1',
        role: 'assistant',
        content: 'We are open daily from 8:00 AM to 8:00 PM.',
        sequenceNumber: 2,
        toolCalls: [
          { name: 'check_hours', arguments: { day: 'today' } },
        ],
        retrievedCitations: [
          { documentName: 'clinic-policy.pdf', score: 0.95, snippet: 'Opens daily at 8:00 AM' },
        ],
      },
      session: {
        _id: 'sess-2',
        metrics: { turnCount: 2, totalTokens: 120, estimatedCostUsdCents: 0.25 },
        activeProvider: 'openai',
        activeModel: 'gpt-4o',
      },
    });

    render(
      <AgentTestDrawer
        isOpen={true}
        onClose={vi.fn()}
        agent={mockAgent}
        activeVersion={mockVersion}
      />
    );

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Ask the AI agent anything/i)).toBeInTheDocument();
    });

    const input = screen.getByPlaceholderText(/Ask the AI agent anything/i);
    fireEvent.change(input, { target: { value: 'What are your dental clinic hours?' } });
    fireEvent.click(screen.getByRole('button', { name: /send/i }));

    await waitFor(() => {
      expect(screen.getByText('We are open daily from 8:00 AM to 8:00 PM.')).toBeInTheDocument();
      expect(screen.getByText(/Tool Execution: check_hours/)).toBeInTheDocument();
      expect(screen.getByText(/Grounded Sources/)).toBeInTheDocument();
      expect(screen.getByText('120 tokens')).toBeInTheDocument();
    });
  });
});

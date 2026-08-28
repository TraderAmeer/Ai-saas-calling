import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import VoicePlaygroundPage from '../pages/VoicePlaygroundPage';

vi.mock('../features/agents/api/agentApi', () => ({
  agentApi: {
    listAgents: vi.fn().mockResolvedValue({
      agents: [
        {
          _id: 'agent_123',
          name: 'Customer Support Bot',
          status: 'published',
          activeVersionNumber: 1,
        },
      ],
    }),
  },
}));

vi.mock('../features/conversation/api/conversationApi', () => ({
  conversationApi: {
    createSession: vi.fn().mockResolvedValue({
      session: { _id: 'session_mock_1' },
      greetingMessage: {
        _id: 'msg_greet',
        role: 'assistant',
        content: 'Hello! I am your AI Voice Assistant. How can I help you today?',
      },
    }),
    submitMessage: vi.fn().mockResolvedValue({
      assistantMessage: {
        _id: 'msg_assistant',
        role: 'assistant',
        content: 'Our product is an AI-powered voice platform.',
      },
    }),
  },
}));

describe('VoicePlaygroundPage Component', () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  it('renders Voice Playground with microphone button and controls', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <VoicePlaygroundPage />
        </BrowserRouter>
      </QueryClientProvider>
    );

    expect(screen.getByTestId('voice-playground-page')).toBeInTheDocument();
    expect(screen.getByText(/Testing AI Voice Studio/i)).toBeInTheDocument();
    expect(screen.getByText(/Start Live Voice Call/i)).toBeInTheDocument();
  });
});

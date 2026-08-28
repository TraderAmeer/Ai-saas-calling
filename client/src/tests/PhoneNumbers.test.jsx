import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import PhoneNumbersPage from '../pages/PhoneNumbersPage';
import { telephonyApi } from '../features/telephony/api/telephonyApi';
import { agentApi } from '../features/agents/api/agentApi';

vi.mock('../features/telephony/api/telephonyApi', () => ({
  telephonyApi: {
    listNumbers: vi.fn(),
    provisionNumber: vi.fn(),
    updateNumber: vi.fn(),
    releaseNumber: vi.fn(),
  },
}));

vi.mock('../features/agents/api/agentApi', () => ({
  agentApi: {
    listAgents: vi.fn(),
  },
}));

describe('Phase 6 Frontend: Virtual Phone Numbers', () => {
  let queryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });

    telephonyApi.listNumbers.mockResolvedValue({
      numbers: [
        {
          _id: 'num_101',
          phoneNumber: '+12025550199',
          countryCode: 'US',
          provider: 'twilio',
          status: 'assigned',
          assignedAgentId: { _id: 'ag_1', name: 'Concierge Voice Bot' },
          configuration: { recordCalls: true },
        },
      ],
      total: 1,
    });

    agentApi.listAgents.mockResolvedValue({
      agents: [{ _id: 'ag_1', name: 'Concierge Voice Bot', activeVersionNumber: 1 }],
    });
  });

  it('renders PhoneNumbersPage with provisioned numbers list', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <PhoneNumbersPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByText(/Virtual Phone Numbers/i)).toBeDefined();
    await waitFor(() => {
      expect(screen.getByText('+12025550199')).toBeDefined();
      expect(screen.getByText('Concierge Voice Bot')).toBeDefined();
    });
  });

  it('opens provisioning modal when clicking Provision New Number', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <PhoneNumbersPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    const btn = screen.getByText('Provision New Number');
    fireEvent.click(btn);

    await waitFor(() => {
      expect(screen.getByPlaceholderText('+12025550199')).toBeDefined();
    });
  });
});

import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import CallsPage from '../pages/CallsPage';
import CallDetailPage from '../pages/CallDetailPage';
import { telephonyApi } from '../features/telephony/api/telephonyApi';
import { agentApi } from '../features/agents/api/agentApi';

vi.mock('../features/telephony/api/telephonyApi', () => ({
  telephonyApi: {
    listCalls: vi.fn(),
    getCallById: vi.fn(),
    getCallEvents: vi.fn(),
    getAnalyticsOverview: vi.fn(),
    listNumbers: vi.fn(),
    initiateCall: vi.fn(),
    terminateCall: vi.fn(),
  },
}));

vi.mock('../features/agents/api/agentApi', () => ({
  agentApi: {
    listAgents: vi.fn(),
  },
}));

describe('Phase 6 Frontend: Voice Calls & Telephony', () => {
  let queryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });

    telephonyApi.getAnalyticsOverview.mockResolvedValue({
      totalCalls: 42,
      completedCalls: 38,
      answerRatePercent: 90.5,
      totalDurationSeconds: 7560,
      avgDurationSeconds: 180,
      totalCostUsd: 14.52,
      directionBreakdown: { inbound: 24, outbound: 18 },
    });

    telephonyApi.listCalls.mockResolvedValue({
      calls: [
        {
          _id: 'call_123',
          direction: 'inbound',
          fromNumber: '+14155552671',
          toNumber: '+12025550101',
          status: 'completed',
          durationSeconds: 145,
          cost: { totalCostCents: 4.8 },
          agentId: { name: 'Concierge AI' },
          agentVersionId: { versionNumber: 2 },
          createdAt: new Date().toISOString(),
        },
      ],
      total: 1,
      page: 1,
      totalPages: 1,
    });

    telephonyApi.getCallById.mockResolvedValue({
      _id: 'call_123',
      direction: 'inbound',
      fromNumber: '+14155552671',
      toNumber: '+12025550101',
      status: 'completed',
      telephonyProvider: 'twilio',
      providerCallId: 'CA_mock_sid_123',
      durationSeconds: 145,
      cost: {
        telephonyCostCents: 2.18,
        sttCostCents: 1.16,
        llmCostCents: 0.94,
        ttsCostCents: 0.52,
        totalCostCents: 4.8,
      },
      agentId: { name: 'Concierge AI' },
      agentVersionId: { versionNumber: 2 },
      terminationReason: 'caller_hangup',
      recording: { status: 'completed', recordingUrlSafeReference: '/mock.wav' },
      createdAt: new Date().toISOString(),
    });

    telephonyApi.getCallEvents.mockResolvedValue([
      {
        _id: 'ev_1',
        sequenceNumber: 1,
        eventType: 'speech.started',
        timestamp: new Date().toISOString(),
      },
      {
        _id: 'ev_2',
        sequenceNumber: 2,
        eventType: 'transcript.final',
        payload: { text: 'What time do you close tonight?' },
        timestamp: new Date().toISOString(),
      },
      {
        _id: 'ev_3',
        sequenceNumber: 3,
        eventType: 'ai.response',
        payload: { response: 'We are open until 10:00 PM tonight.' },
        latencyMs: 240,
        timestamp: new Date().toISOString(),
      },
    ]);

    telephonyApi.listNumbers.mockResolvedValue({
      numbers: [{ _id: 'num_1', phoneNumber: '+12025550101', countryCode: 'US' }],
    });

    agentApi.listAgents.mockResolvedValue({
      agents: [{ _id: 'ag_1', name: 'Concierge AI', activeVersionNumber: 2 }],
    });
  });

  it('renders CallsPage with KPIs, filters, and call records table', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <CallsPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByText(/Voice Calls & Telephony/i)).toBeDefined();
    await waitFor(() => {
      expect(screen.getByText('42')).toBeDefined();
      expect(screen.getByText('+14155552671')).toBeDefined();
      expect(screen.getByText('Concierge AI')).toBeDefined();
    });
  });

  it('renders CallDetailPage with dialogue transcripts and cost profiler', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/app/calls/call_123']}>
          <Routes>
            <Route path="/app/calls/:id" element={<CallDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('+14155552671')).toBeDefined();
      expect(screen.getByText('What time do you close tonight?')).toBeDefined();
      expect(screen.getByText('We are open until 10:00 PM tonight.')).toBeDefined();
      expect(screen.getByText('Cost & Latency Profiler')).toBeDefined();
    });
  });
});

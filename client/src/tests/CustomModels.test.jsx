import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { configureStore } from '@reduxjs/toolkit';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import authReducer from '../app/store/slices/authSlice';
import ModelsPage from '../pages/ModelsPage';
import FineTuningPage from '../pages/FineTuningPage';
import { customModelApi } from '../features/models/api/customModelApi';

vi.mock('../features/models/api/customModelApi', () => ({
  customModelApi: {
    getEngineHealth: vi.fn(),
    listCustomModels: vi.fn(),
    listTrainingJobs: vi.fn(),
    startTrainingJob: vi.fn(),
    cancelTrainingJob: vi.fn(),
  },
}));

const renderWithProviders = (ui, initialEntries = ['/app/models']) => {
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
        organization: { _id: 'org1', name: 'Vocalis AI Org' },
        isAuthenticated: true,
      },
    },
  });

  return render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={initialEntries}>
          <Routes>
            <Route path="/app/models" element={ui} />
            <Route path="/app/models/fine-tune" element={ui} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>
  );
};

describe('Phase 7 Frontend: Self-Hosted AI Models & LoRA Fine-Tuning Studio', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders ModelsPage with logical deployments and self-hosted invariants', async () => {
    customModelApi.getEngineHealth.mockResolvedValue({
      status: 'healthy',
      telemetry: {
        cuda_available: false,
        device_name: 'CPU Engine',
        system_ram: { total_gb: 32, available_gb: 24 },
      },
      metrics: {
        uptime_seconds: 3600,
        total_tokens: 125000,
        avg_tokens_per_sec: 45.8,
        completed_requests: 150,
        active_requests: 2,
      },
    });

    customModelApi.listCustomModels.mockResolvedValue({
      models: [
        {
          _id: 'model_123',
          name: 'Retail Support LoRA v1',
          logicalAlias: 'vocalis-7b-instruct',
          modelVersion: 'v1.0',
          status: 'ready',
          evaluationMetrics: { validationLoss: 0.28, benchmarkAccuracyPercent: 94.4 },
          createdAt: new Date().toISOString(),
        },
      ],
      total: 1,
    });

    renderWithProviders(<ModelsPage />, ['/app/models']);

    // Verify Invariant Top Banner
    expect(screen.getByText(/Vocalis Self-Hosted AI Control Plane/i)).toBeInTheDocument();
    expect(screen.getByText(/Zero External LLM Dependency/i)).toBeInTheDocument();

    // Verify Logical Model Tiers
    expect(screen.getByText('vocalis-7b-instruct')).toBeInTheDocument();
    expect(screen.getByText('vocalis-3b-fast')).toBeInTheDocument();
    expect(screen.getByText('vocalis-1.5b-edge')).toBeInTheDocument();

    // Verify custom model item
    await waitFor(() => {
      expect(screen.getByText(/Retail Support LoRA v1/i)).toBeInTheDocument();
    });
  });

  it('renders FineTuningPage and handles LoRA job creation', async () => {
    customModelApi.listTrainingJobs.mockResolvedValue({
      jobs: [
        {
          _id: 'job_456',
          jobId: 'train_17000_abcd',
          status: 'completed',
          progressPercent: 100,
          evalMetrics: { validationLoss: 0.31, benchmarkAccuracyPercent: 93.8 },
        },
      ],
      total: 1,
    });

    customModelApi.startTrainingJob.mockResolvedValue({
      trainingJob: { jobId: 'train_9999_wxyz', status: 'queued' },
    });

    renderWithProviders(<FineTuningPage />, ['/app/models/fine-tune']);

    expect(screen.getByText(/LoRA Fine-Tuning Studio/i)).toBeInTheDocument();
    expect(screen.getByText(/Zero Base Model Mutation/i)).toBeInTheDocument();

    // Fill form and submit
    const nameInput = screen.getByPlaceholderText(/e.g. Retail Support LoRA v1/i);
    fireEvent.change(nameInput, { target: { value: 'Inbound Sales LoRA' } });

    const submitBtn = screen.getByText(/Dispatch Fine-Tuning Job/i);
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(customModelApi.startTrainingJob).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Inbound Sales LoRA',
          baseModelAlias: 'vocalis-7b-instruct',
        })
      );
    });
  });
});

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { configureStore } from '@reduxjs/toolkit';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import authReducer from '../app/store/slices/authSlice';
import KnowledgePage from '../pages/KnowledgePage';
import KnowledgeDetailPage from '../pages/KnowledgeDetailPage';
import { knowledgeApi } from '../features/knowledge/api/knowledgeApi';

vi.mock('../features/knowledge/api/knowledgeApi', () => ({
  knowledgeApi: {
    listKnowledgeBases: vi.fn(),
    getKnowledgeBaseById: vi.fn(),
    createKnowledgeBase: vi.fn(),
    updateKnowledgeBase: vi.fn(),
    deleteKnowledgeBase: vi.fn(),
    reconcileKnowledgeBase: vi.fn(),
    listDocuments: vi.fn(),
    uploadDocument: vi.fn(),
    ingestRawText: vi.fn(),
    getDocumentById: vi.fn(),
    getDocumentChunks: vi.fn(),
    retryDocument: vi.fn(),
    deleteDocument: vi.fn(),
    semanticQuery: vi.fn(),
  },
}));

const renderWithProviders = (ui, initialEntries = ['/app/knowledge']) => {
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
        organization: { _id: 'org1', name: 'Acme Health' },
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
            <Route path="/app/knowledge" element={ui} />
            <Route path="/app/knowledge/:id" element={<KnowledgeDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>
  );
};

describe('Phase 4: Knowledge Base & RAG Frontend', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('KnowledgePage (List View)', () => {
    it('renders knowledge base cards with metrics and model badges', async () => {
      knowledgeApi.listKnowledgeBases.mockResolvedValueOnce({
        knowledgeBases: [
          {
            _id: 'kb-1',
            name: 'Dental Support Docs',
            description: 'Emergency protocols and pricing',
            embeddingProfile: { model: 'text-embedding-3-small', dimensions: 1536 },
            metrics: { documentCount: 5, totalChunks: 42, totalTokens: 12500 },
          },
        ],
        pagination: { total: 1, page: 1, limit: 10, totalPages: 1 },
      });

      renderWithProviders(<KnowledgePage />);

      await waitFor(() => {
        expect(screen.getByText('Dental Support Docs')).toBeInTheDocument();
        expect(screen.getByText('Emergency protocols and pricing')).toBeInTheDocument();
        expect(screen.getByText('5')).toBeInTheDocument();
        expect(screen.getByText('42')).toBeInTheDocument();
        expect(screen.getByText('12.5k')).toBeInTheDocument();
        expect(screen.getByText('New Knowledge Base')).toBeInTheDocument();
      });
    });

    it('opens create modal when clicking New Knowledge Base', async () => {
      knowledgeApi.listKnowledgeBases.mockResolvedValueOnce({
        knowledgeBases: [],
        pagination: { total: 0, page: 1, limit: 10, totalPages: 1 },
      });

      renderWithProviders(<KnowledgePage />);

      await waitFor(() => {
        expect(screen.getAllByText('New Knowledge Base').length).toBeGreaterThanOrEqual(1);
      });

      fireEvent.click(screen.getAllByText('New Knowledge Base')[0]);

      await waitFor(() => {
        expect(screen.getByText('Create New Knowledge Base')).toBeInTheDocument();
        expect(screen.getByLabelText(/knowledge base name/i)).toBeInTheDocument();
      });
    });
  });

  describe('KnowledgeDetailPage (Workspace)', () => {
    const mockKb = {
      _id: 'kb-100',
      name: 'Clinic FAQ & Procedures',
      description: 'Official policies and medical guidelines',
      embeddingProfile: { model: 'text-embedding-3-small', dimensions: 1536 },
      metrics: { documentCount: 2, totalChunks: 12, totalTokens: 4500 },
    };

    const mockDocs = {
      documents: [
        {
          _id: 'doc-1',
          name: 'emergency-guide.pdf',
          sourceType: 'pdf',
          status: 'indexed',
          chunkCount: 8,
          tokenCount: 3000,
          fileSize: 102400,
        },
        {
          _id: 'doc-2',
          name: 'corrupted.docx',
          sourceType: 'docx',
          status: 'failed',
          processingError: 'Parser timed out',
          chunkCount: 0,
          tokenCount: 0,
        },
      ],
      pagination: { total: 2, page: 1, limit: 100, totalPages: 1 },
    };

    it('renders workspace details, metrics banner, and document table with status badges', async () => {
      knowledgeApi.getKnowledgeBaseById.mockResolvedValueOnce(mockKb);
      knowledgeApi.listDocuments.mockResolvedValueOnce(mockDocs);

      renderWithProviders(<KnowledgeDetailPage />, ['/app/knowledge/kb-100']);

      await waitFor(() => {
        expect(screen.getByText('Clinic FAQ & Procedures')).toBeInTheDocument();
        expect(screen.getByText('emergency-guide.pdf')).toBeInTheDocument();
        expect(screen.getByText('Indexed')).toBeInTheDocument();
        expect(screen.getByText('Failed')).toBeInTheDocument();
        expect(screen.getByText('Parser timed out')).toBeInTheDocument();
      });
    });

    it('opens chunk inspector drawer when clicking eye icon on indexed document', async () => {
      knowledgeApi.getKnowledgeBaseById.mockResolvedValueOnce(mockKb);
      knowledgeApi.listDocuments.mockResolvedValueOnce(mockDocs);
      knowledgeApi.getDocumentChunks.mockResolvedValueOnce({
        chunks: [
          {
            _id: 'chk-1',
            chunkId: 'doc-1_0_abcd1234',
            chunkIndex: 0,
            content: 'Emergency care is available 24/7.',
            tokenCount: 45,
            dimensions: 1536,
            metadata: { sectionHeader: 'Emergency Protocol' },
          },
        ],
        pagination: { total: 1, page: 1, limit: 100, totalPages: 1 },
      });

      renderWithProviders(<KnowledgeDetailPage />, ['/app/knowledge/kb-100']);

      await waitFor(() => {
        expect(screen.getByTitle('Inspect Chunks')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByTitle('Inspect Chunks'));

      await waitFor(() => {
        expect(screen.getByText(/Chunk Inspector/)).toBeInTheDocument();
        expect(screen.getByText('Emergency care is available 24/7.')).toBeInTheDocument();
        expect(screen.getByText('45 tokens')).toBeInTheDocument();
      });
    });

    it('switches to retrieval playground and executes semantic search', async () => {
      knowledgeApi.getKnowledgeBaseById.mockResolvedValueOnce(mockKb);
      knowledgeApi.listDocuments.mockResolvedValueOnce(mockDocs);
      knowledgeApi.semanticQuery.mockResolvedValueOnce({
        query: 'When are you open?',
        resultsCount: 1,
        profileId: 'default-v1',
        results: [
          {
            documentName: 'emergency-guide.pdf',
            sectionHeader: 'Hours',
            score: 0.91,
            content: 'Our doors open daily at 8:00 AM.',
          },
        ],
      });

      renderWithProviders(<KnowledgeDetailPage />, ['/app/knowledge/kb-100']);

      await waitFor(() => {
        expect(screen.getByText('Semantic Retrieval Tester')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText('Semantic Retrieval Tester'));

      await waitFor(() => {
        expect(screen.getByPlaceholderText(/What are your opening hours/i)).toBeInTheDocument();
      });

      const searchInput = screen.getByPlaceholderText(/What are your opening hours/i);
      fireEvent.change(searchInput, { target: { value: 'When are you open?' } });
      fireEvent.click(screen.getByRole('button', { name: /search/i }));

      await waitFor(() => {
        expect(screen.getByText('Retrieved Sources (1 matches)')).toBeInTheDocument();
        expect(screen.getByText('Our doors open daily at 8:00 AM.')).toBeInTheDocument();
        expect(screen.getByText('91.0% Match')).toBeInTheDocument();
      });
    });
  });
});

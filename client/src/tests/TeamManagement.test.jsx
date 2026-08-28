import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { configureStore } from '@reduxjs/toolkit';
import { describe, it, expect, vi } from 'vitest';
import authReducer from '../app/store/slices/authSlice';
import UserTable from '../features/users/components/UserTable';
import { userApi } from '../features/users/api/userApi';

vi.mock('../features/users/api/userApi', () => ({
  userApi: {
    listUsers: vi.fn(),
  },
}));

const renderWithProviders = (currentUserRole = 'owner') => {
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
        user: { _id: 'u1', name: 'Alice Owner', role: currentUserRole },
        organization: { _id: 'org1', name: 'Acme Corp' },
        isAuthenticated: true,
        isInitialized: true,
      },
    },
  });

  return render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <UserTable />
      </QueryClientProvider>
    </Provider>
  );
};

describe('UserTable Component', () => {
  it('renders team users list from API', async () => {
    userApi.listUsers.mockResolvedValueOnce({
      users: [
        {
          _id: 'u1',
          name: 'Alice Owner',
          email: 'alice@acme.com',
          role: 'owner',
          status: 'active',
          createdAt: new Date().toISOString(),
        },
        {
          _id: 'u2',
          name: 'Bob Agent',
          email: 'bob@acme.com',
          role: 'agent',
          status: 'active',
          createdAt: new Date().toISOString(),
        },
      ],
      pagination: { total: 2, page: 1, limit: 10, totalPages: 1 },
    });

    renderWithProviders('owner');

    await waitFor(() => {
      expect(screen.getByText('Alice Owner')).toBeInTheDocument();
      expect(screen.getByText('bob@acme.com')).toBeInTheDocument();
      expect(screen.getByText('Add Member')).toBeInTheDocument();
    });
  });

  it('hides Add Member button when logged in as viewer or agent', async () => {
    userApi.listUsers.mockResolvedValueOnce({
      users: [],
      pagination: { total: 0, page: 1, limit: 10, totalPages: 1 },
    });

    renderWithProviders('agent');

    await waitFor(() => {
      expect(screen.queryByText('Add Member')).not.toBeInTheDocument();
    });
  });
});

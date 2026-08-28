import React from 'react';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import { describe, it, expect } from 'vitest';
import authReducer from '../app/store/slices/authSlice';
import ProtectedRoute from '../app/router/ProtectedRoute';

const renderWithAuth = (initialState, allowedRoles = null) => {
  const store = configureStore({
    reducer: {
      auth: authReducer,
    },
    preloadedState: {
      auth: initialState,
    },
  });

  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/protected']}>
        <Routes>
          <Route
            path="/protected"
            element={
              <ProtectedRoute allowedRoles={allowedRoles}>
                <div>Secret Content</div>
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<div>Login Page</div>} />
          <Route path="/app/dashboard" element={<div>Dashboard Page</div>} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
};

describe('ProtectedRoute Guard', () => {
  it('redirects to /login if user is unauthenticated', () => {
    renderWithAuth({
      isAuthenticated: false,
      isInitialized: true,
      user: null,
      accessToken: null,
    });

    expect(screen.getByText('Login Page')).toBeInTheDocument();
    expect(screen.queryByText('Secret Content')).not.toBeInTheDocument();
  });

  it('renders children if user is authenticated', () => {
    renderWithAuth({
      isAuthenticated: true,
      isInitialized: true,
      user: { role: 'owner' },
      accessToken: 'sample-token',
    });

    expect(screen.getByText('Secret Content')).toBeInTheDocument();
  });

  it('redirects to dashboard if user does not have allowed role', () => {
    renderWithAuth(
      {
        isAuthenticated: true,
        isInitialized: true,
        user: { role: 'agent' },
        accessToken: 'sample-token',
      },
      ['owner', 'admin'] // only owner/admin allowed
    );

    expect(screen.getByText('Dashboard Page')).toBeInTheDocument();
    expect(screen.queryByText('Secret Content')).not.toBeInTheDocument();
  });
});

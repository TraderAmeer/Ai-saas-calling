import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import { describe, it, expect, vi } from 'vitest';
import authReducer from '../app/store/slices/authSlice';
import LoginForm from '../features/auth/components/LoginForm';
import { authApi } from '../features/auth/api/authApi';

vi.mock('../features/auth/api/authApi', () => ({
  authApi: {
    login: vi.fn(),
  },
}));

const renderWithProviders = (ui) => {
  const store = configureStore({
    reducer: {
      auth: authReducer,
    },
  });

  return render(
    <Provider store={store}>
      <BrowserRouter>{ui}</BrowserRouter>
    </Provider>
  );
};

describe('LoginForm Component', () => {
  it('renders login form inputs and submit button', () => {
    renderWithProviders(<LoginForm />);

    expect(screen.getByLabelText(/work email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^password$/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /sign in to workspace/i })
    ).toBeInTheDocument();
  });

  it('shows validation errors when submitted with empty fields', async () => {
    renderWithProviders(<LoginForm />);

    const submitBtn = screen.getByRole('button', {
      name: /sign in to workspace/i,
    });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/email is required/i)).toBeInTheDocument();
      expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    });
  });

  it('calls authApi.login with entered credentials upon submission', async () => {
    authApi.login.mockResolvedValueOnce({
      user: { _id: '123', email: 'test@example.com', role: 'owner' },
      organization: { _id: 'org1', name: 'Test Org' },
      accessToken: 'sample-jwt-token',
    });

    renderWithProviders(<LoginForm />);

    fireEvent.change(screen.getByLabelText(/work email/i), {
      target: { value: 'test@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: 'Password123!' },
    });

    fireEvent.click(
      screen.getByRole('button', { name: /sign in to workspace/i })
    );

    await waitFor(() => {
      expect(authApi.login).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'Password123!',
      });
    });
  });
});

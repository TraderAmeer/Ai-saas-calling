import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import { describe, it, expect, vi } from 'vitest';
import authReducer from '../app/store/slices/authSlice';
import RegisterForm from '../features/auth/components/RegisterForm';
import { authApi } from '../features/auth/api/authApi';

vi.mock('../features/auth/api/authApi', () => ({
  authApi: {
    register: vi.fn(),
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

describe('RegisterForm Component', () => {
  it('renders all required registration fields', () => {
    renderWithProviders(<RegisterForm />);

    expect(screen.getByLabelText(/organization \/ company name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/your full name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/work email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^create password/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^confirm password/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /create workspace & launch/i })
    ).toBeInTheDocument();
  });

  it('rejects submission when passwords do not match', async () => {
    renderWithProviders(<RegisterForm />);

    fireEvent.change(screen.getByLabelText(/organization \/ company name/i), {
      target: { value: 'Acme Inc' },
    });
    fireEvent.change(screen.getByLabelText(/your full name/i), {
      target: { value: 'John Doe' },
    });
    fireEvent.change(screen.getByLabelText(/work email address/i), {
      target: { value: 'john@acme.com' },
    });
    fireEvent.change(screen.getByLabelText(/^create password/i), {
      target: { value: 'Password123!' },
    });
    fireEvent.change(screen.getByLabelText(/^confirm password/i), {
      target: { value: 'DifferentPassword123!' },
    });

    fireEvent.click(
      screen.getByRole('button', { name: /create workspace & launch/i })
    );

    await waitFor(() => {
      expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
    });
  });

  it('rejects weak password without numbers or uppercase letters', async () => {
    renderWithProviders(<RegisterForm />);

    fireEvent.change(screen.getByLabelText(/^create password/i), {
      target: { value: 'simplepassword' },
    });
    fireEvent.change(screen.getByLabelText(/^confirm password/i), {
      target: { value: 'simplepassword' },
    });

    fireEvent.click(
      screen.getByRole('button', { name: /create workspace & launch/i })
    );

    await waitFor(() => {
      expect(
        screen.getByText(/password must be at least 8 characters/i)
      ).toBeInTheDocument();
    });
  });
});

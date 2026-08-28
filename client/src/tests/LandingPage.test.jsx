import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import LandingPage from '../pages/LandingPage';

describe('LandingPage Component', () => {
  it('renders landing page with realistic phone call simulation and Ledgzo AI branding', () => {
    render(
      <BrowserRouter>
        <LandingPage />
      </BrowserRouter>
    );

    expect(screen.getByText(/Autonomous Voice AI/i)).toBeInTheDocument();
    expect(screen.getByText(/Real Voice Calling Experience/i)).toBeInTheDocument();
    expect(screen.getByText(/See How Ledgzo AI Calls Your Customer in Real Life/i)).toBeInTheDocument();
    expect(screen.getByText(/Why Businesses Switch From Human Support to Ledgzo AI/i)).toBeInTheDocument();
    expect(screen.getByText(/Frequently Asked Questions/i)).toBeInTheDocument();
  });
});

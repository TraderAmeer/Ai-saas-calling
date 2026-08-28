import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import LeadsPage from '../pages/LeadsPage';
import apiClient from '../lib/axios';

let mockCurrentUser = { role: 'admin', organizationId: 'org_123' };

vi.mock('../lib/axios', () => {
  const client = {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  };
  return {
    default: client,
    apiClient: client,
  };
});

vi.mock('react-redux', () => ({
  useSelector: vi.fn((selector) => {
    if (typeof selector === 'function') {
      return selector({ auth: { user: mockCurrentUser } }) || mockCurrentUser;
    }
    return mockCurrentUser;
  }),
  useDispatch: () => vi.fn(),
}));

describe('Phase 8: Speed-to-Lead Frontend Suite', () => {
  const mockLeads = [
    {
      _id: 'lead_1',
      name: 'Rahul Sharma',
      email: 'rahul@example.com',
      phoneNumber: '9849785616',
      normalizedPhoneNumber: '+919849785616',
      source: 'speed_to_lead_web',
      status: 'new',
      callCount: 0,
      lastContactedAt: null,
      assignedAgentId: { name: 'Support Voice Bot' },
      assignedAgentVersionId: { versionNumber: 1 },
    },
    {
      _id: 'lead_2',
      name: 'Vikram Mehta',
      email: 'vikram@example.com',
      phoneNumber: '+12025550199',
      normalizedPhoneNumber: '+12025550199',
      source: 'landing_page_widget',
      status: 'calling',
      callCount: 1,
      lastContactedAt: new Date().toISOString(),
      assignedAgentId: { name: 'Sales AI' },
      assignedAgentVersionId: { versionNumber: 2 },
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    mockCurrentUser = { role: 'admin', organizationId: 'org_123' };
    apiClient.get.mockResolvedValue({
      data: {
        success: true,
        data: {
          leads: mockLeads,
          pagination: { page: 1, limit: 20, total: 2, pages: 1 },
        },
      },
    });
  });

  it('renders LeadsPage table with lead details, phone number, status badges, and action buttons', async () => {
    mockCurrentUser = { role: 'admin', organizationId: 'org_123' };

    render(
      <MemoryRouter>
        <LeadsPage />
      </MemoryRouter>
    );

    expect(screen.getByText('Speed-to-Lead Management')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Search by lead name/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getAllByText('Rahul Sharma').length).toBeGreaterThan(0);
      expect(screen.getAllByText('+919849785616').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Vikram Mehta').length).toBeGreaterThan(0);
      expect(screen.getAllByText('+12025550199').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Calling...').length).toBeGreaterThan(0);
    });
  });

  it('triggers manual outbound carrier call on clicking Call button', async () => {
    mockCurrentUser = { role: 'owner', organizationId: 'org_123' };

    apiClient.post.mockResolvedValue({
      data: { success: true, message: 'Call initiated' },
    });

    render(
      <MemoryRouter>
        <LeadsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText('Rahul Sharma').length).toBeGreaterThan(0);
    });

    const callButtons = screen.getAllByRole('button', { name: /Call/i });
    fireEvent.click(callButtons[0]);

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        '/leads/lead_1/call',
        {},
        expect.objectContaining({
          headers: expect.objectContaining({ 'Idempotency-Key': expect.any(String) }),
        })
      );
    });
  });

  it('dispatches WhatsApp link on clicking WhatsApp button', async () => {
    mockCurrentUser = { role: 'admin', organizationId: 'org_123' };

    apiClient.post.mockResolvedValue({
      data: {
        success: true,
        data: {
          whatsapp: { directWaLink: 'https://wa.me/919849785616?text=test' },
        },
      },
    });

    render(
      <MemoryRouter>
        <LeadsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText('Rahul Sharma').length).toBeGreaterThan(0);
    });

    const waButtons = screen.getAllByRole('button', { name: /WhatsApp/i });
    fireEvent.click(waButtons[0]);

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/leads/lead_1/whatsapp', {});
    });
  });

  it('hides Action Call buttons for Viewer role', async () => {
    mockCurrentUser = { role: 'viewer', organizationId: 'org_123' };

    render(
      <MemoryRouter>
        <LeadsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText('Rahul Sharma').length).toBeGreaterThan(0);
    });

    // Viewer role should not see Call or WhatsApp buttons
    expect(screen.queryByRole('button', { name: /^Call$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^WhatsApp$/i })).not.toBeInTheDocument();
  });
});

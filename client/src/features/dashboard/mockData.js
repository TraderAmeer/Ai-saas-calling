/**
 * Phase 2 Dashboard Preview Mock Data
 * NOTE: Real calling, agent, and telephony analytics will be connected in Phase 3.
 * These data objects are strictly isolated for UI demonstration purposes.
 */

export const MOCK_DASHBOARD_STATS = {
  callsToday: {
    value: 248,
    change: '+18.2%',
    isPositive: true,
    label: 'Total Completed Calls',
  },
  activeAgents: {
    value: 6,
    change: '+2 new',
    isPositive: true,
    label: 'Configured Voice Agents',
  },
  successRate: {
    value: '94.6%',
    change: '+1.4%',
    isPositive: true,
    label: 'Conversation Resolution',
  },
  avgDuration: {
    value: '2m 45s',
    change: '-12s',
    isPositive: true,
    label: 'Avg Call Duration',
  },
};

export const MOCK_RECENT_CALLS = [
  {
    id: 'call-101',
    agentName: 'Customer Support Bot (Sara)',
    caller: '+1 (555) 234-5678',
    status: 'completed',
    outcome: 'Appointment Booked',
    duration: '3m 12s',
    time: '4 mins ago',
  },
  {
    id: 'call-102',
    agentName: 'Outbound Inbound Qualifier',
    caller: '+1 (555) 876-5432',
    status: 'completed',
    outcome: 'Transferred to Human',
    duration: '1m 45s',
    time: '22 mins ago',
  },
  {
    id: 'call-103',
    agentName: 'Lead Generation Specialist',
    caller: '+44 20 7946 0912',
    status: 'completed',
    outcome: 'Information Provided',
    duration: '4m 05s',
    time: '1 hour ago',
  },
  {
    id: 'call-104',
    agentName: 'Sara - Support Agent',
    caller: '+1 (555) 345-6789',
    status: 'missed',
    outcome: 'Caller Dropped',
    duration: '0m 18s',
    time: '2 hours ago',
  },
];

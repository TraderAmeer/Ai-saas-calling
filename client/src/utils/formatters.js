/**
 * Utility functions for formatting strings, dates, and numbers
 */

export const formatDate = (dateString, options = {}) => {
  if (!dateString) return '—';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...options,
  }).format(date);
};

export const formatDateTime = (dateString) => {
  if (!dateString) return '—';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
};

export const formatRole = (role) => {
  if (!role) return '—';
  const roles = {
    owner: 'Owner',
    admin: 'Admin',
    manager: 'Manager',
    agent: 'Agent',
    viewer: 'Viewer',
  };
  return roles[role] || role.charAt(0).toUpperCase() + role.slice(1);
};

export const formatStatus = (status) => {
  if (!status) return '—';
  const statuses = {
    active: 'Active',
    suspended: 'Suspended',
    pending: 'Pending',
    cancelled: 'Cancelled',
  };
  return statuses[status] || status.charAt(0).toUpperCase() + status.slice(1);
};

export const formatPlan = (plan) => {
  if (!plan) return 'Starter';
  const plans = {
    starter: 'Starter Tier',
    growth: 'Growth Tier',
    enterprise: 'Enterprise Tier',
  };
  return plans[plan] || plan.charAt(0).toUpperCase() + plan.slice(1);
};

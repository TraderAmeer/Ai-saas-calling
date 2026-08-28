import apiClient from '../../../lib/axios';

/**
 * Telephony & Voice API client
 */
export const telephonyApi = {
  // Phone Numbers
  listNumbers: async (params = {}) => {
    const response = await apiClient.get('/telephony/numbers', { params });
    return response.data?.data || response.data;
  },

  searchAvailableNumbers: async (params = {}) => {
    const response = await apiClient.get('/telephony/numbers/available', { params });
    return response.data?.data || response.data;
  },

  provisionNumber: async (payload) => {
    const response = await apiClient.post('/telephony/numbers/provision', payload);
    return response.data?.data || response.data;
  },

  updateNumber: async (id, payload) => {
    const response = await apiClient.patch(`/telephony/numbers/${id}`, payload);
    return response.data?.data || response.data;
  },

  releaseNumber: async (id) => {
    const response = await apiClient.delete(`/telephony/numbers/${id}`);
    return response.data?.data || response.data;
  },

  // Calls
  initiateCall: async (payload) => {
    const response = await apiClient.post('/telephony/calls', payload);
    return response.data?.data || response.data;
  },

  listCalls: async (params = {}) => {
    const response = await apiClient.get('/telephony/calls', { params });
    return response.data?.data || response.data;
  },

  getCallById: async (id) => {
    const response = await apiClient.get(`/telephony/calls/${id}`);
    return response.data?.data || response.data;
  },

  getCallEvents: async (id) => {
    const response = await apiClient.get(`/telephony/calls/${id}/events`);
    return response.data?.data || response.data;
  },

  terminateCall: async (id, reason = 'agent_hangup') => {
    const response = await apiClient.post(`/telephony/calls/${id}/terminate`, { reason });
    return response.data?.data || response.data;
  },

  // Analytics
  getAnalyticsOverview: async (params = {}) => {
    const response = await apiClient.get('/telephony/analytics/overview', { params });
    return response.data?.data || response.data;
  },

  getAnalyticsByAgent: async (params = {}) => {
    const response = await apiClient.get('/telephony/analytics/by-agent', { params });
    return response.data?.data || response.data;
  },
};

export default telephonyApi;

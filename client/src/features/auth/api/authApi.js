import apiClient from '../../../lib/axios';

export const authApi = {
  /**
   * Registers a new organization and owner
   */
  register: async (payload) => {
    const response = await apiClient.post('/auth/register', payload);
    return response.data.data;
  },

  /**
   * Logs in a user
   */
  login: async (credentials) => {
    const response = await apiClient.post('/auth/login', credentials);
    return response.data.data;
  },

  /**
   * Refreshes access token via HTTP-only cookie
   */
  refresh: async () => {
    const response = await apiClient.post('/auth/refresh');
    return response.data.data;
  },

  /**
   * Logs out user and revokes session
   */
  logout: async () => {
    const response = await apiClient.post('/auth/logout');
    return response.data;
  },

  /**
   * Gets currently authenticated user profile
   */
  getMe: async () => {
    const response = await apiClient.get('/auth/me');
    return response.data.data;
  },
};

export default authApi;

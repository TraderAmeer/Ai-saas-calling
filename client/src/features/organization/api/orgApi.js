import apiClient from '../../../lib/axios';

export const orgApi = {
  /**
   * Fetches current organization profile
   */
  getMyOrganization: async () => {
    const response = await apiClient.get('/organizations/me');
    return response.data.data;
  },

  /**
   * Updates organization name
   */
  updateMyOrganization: async (data) => {
    const response = await apiClient.patch('/organizations/me', data);
    return response.data.data;
  },
};

export default orgApi;

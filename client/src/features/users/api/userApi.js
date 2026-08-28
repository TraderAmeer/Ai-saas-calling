import apiClient from '../../../lib/axios';

export const userApi = {
  /**
   * Lists organization users with pagination and search
   */
  listUsers: async ({ page = 1, limit = 10, role, status, search } = {}) => {
    const params = { page, limit };
    if (role) params.role = role;
    if (status) params.status = status;
    if (search) params.search = search;

    const response = await apiClient.get('/organizations/me/users', { params });
    return response.data.data;
  },

  /**
   * Gets specific organization user by ID
   */
  getUserById: async (userId) => {
    const response = await apiClient.get(`/organizations/me/users/${userId}`);
    return response.data.data;
  },

  /**
   * Creates a new organization user
   */
  createUser: async (payload) => {
    const response = await apiClient.post('/organizations/me/users', payload);
    return response.data.data;
  },

  /**
   * Updates an organization user
   */
  updateUser: async (userId, payload) => {
    const response = await apiClient.patch(`/organizations/me/users/${userId}`, payload);
    return response.data.data;
  },
};

export default userApi;

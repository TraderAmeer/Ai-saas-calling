import apiClient from '../../../lib/axios';

export const agentApi = {
  /**
   * List organization agents with search, status filter, and pagination
   */
  listAgents: async ({ page = 1, limit = 10, status, search } = {}) => {
    const params = { page, limit };
    if (status) params.status = status;
    if (search) params.search = search;

    const response = await apiClient.get('/agents', { params });
    return response.data.data;
  },

  /**
   * Get agent by ID with draft configuration & active version
   */
  getAgentById: async (agentId) => {
    const response = await apiClient.get(`/agents/${agentId}`);
    return response.data.data;
  },

  /**
   * Create new agent in draft state
   */
  createAgent: async (data) => {
    const response = await apiClient.post('/agents', data);
    return response.data.data;
  },

  /**
   * Update agent draft configuration
   */
  updateAgentDraft: async (agentId, data) => {
    const response = await apiClient.patch(`/agents/${agentId}`, data);
    return response.data.data;
  },

  /**
   * Publish agent creating immutable version snapshot
   */
  publishAgent: async (agentId, { changeNote } = {}) => {
    const response = await apiClient.post(`/agents/${agentId}/publish`, { changeNote });
    return response.data.data;
  },

  /**
   * Duplicate an agent into a new draft with clean version history
   */
  duplicateAgent: async (agentId) => {
    const response = await apiClient.post(`/agents/${agentId}/duplicate`);
    return response.data.data;
  },

  /**
   * Archive an agent (soft delete)
   */
  archiveAgent: async (agentId) => {
    const response = await apiClient.post(`/agents/${agentId}/archive`);
    return response.data.data;
  },

  /**
   * Restore an archived agent back to active/draft
   */
  restoreAgent: async (agentId) => {
    const response = await apiClient.post(`/agents/${agentId}/restore`);
    return response.data.data;
  },

  /**
   * List version history for an agent
   */
  listVersions: async (agentId) => {
    const response = await apiClient.get(`/agents/${agentId}/versions`);
    return response.data.data.versions;
  },

  /**
   * Get specific version snapshot by ID
   */
  getVersionById: async (agentId, versionId) => {
    const response = await apiClient.get(`/agents/${agentId}/versions/${versionId}`);
    return response.data.data;
  },

  /**
   * Restore past version snapshot into working draft canvas
   */
  restoreVersionToDraft: async (agentId, versionId) => {
    const response = await apiClient.post(`/agents/${agentId}/versions/${versionId}/restore`);
    return response.data.data;
  },
};

export default agentApi;

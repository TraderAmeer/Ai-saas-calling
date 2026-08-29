import apiClient from '../../../lib/axios';

/**
 * Custom Models & LoRA Fine-Tuning API client
 */
export const customModelApi = {
  // Engine Health & Telemetry
  getEngineHealth: async () => {
    const response = await apiClient.get('/custom-models/health');
    return response.data?.data || response.data;
  },

  // Custom Models
  listCustomModels: async (params = {}) => {
    const response = await apiClient.get('/custom-models', { params });
    return response.data?.data || response.data;
  },

  createCustomModel: async (payload) => {
    const response = await apiClient.post('/custom-models', payload);
    return response.data?.data || response.data;
  },

  assignToAgent: async (modelId, agentId) => {
    const response = await apiClient.post(`/custom-models/${modelId}/assign-agent`, { agentId });
    return response.data?.data || response.data;
  },

  // LoRA Fine-Tuning Jobs
  listTrainingJobs: async (params = {}) => {
    const response = await apiClient.get('/custom-models/training/jobs', { params });
    return response.data?.data || response.data;
  },

  startTrainingJob: async (payload) => {
    const response = await apiClient.post('/custom-models/training/jobs', payload);
    return response.data?.data || response.data;
  },

  getTrainingJobStatus: async (jobId) => {
    const response = await apiClient.get(`/custom-models/training/jobs/${jobId}`);
    return response.data?.data || response.data;
  },

  cancelTrainingJob: async (jobId) => {
    const response = await apiClient.post(`/custom-models/training/jobs/${jobId}/cancel`);
    return response.data?.data || response.data;
  },
};

export default customModelApi;

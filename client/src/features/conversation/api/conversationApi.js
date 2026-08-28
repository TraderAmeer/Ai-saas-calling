import apiClient from '../../../lib/axios';

/**
 * Conversation & AI Runtime API client
 */
export const conversationApi = {
  /**
   * Starts a new conversation session against an Agent's published version
   */
  createSession: async ({ agentId, channel = 'web_chat', contextVariables = {} }) => {
    const response = await apiClient.post('/conversations/sessions', {
      agentId,
      channel,
      contextVariables,
    });
    return response.data?.data || response.data;
  },

  /**
   * Retrieves conversation session details and message history
   */
  getSessionHistory: async (sessionId, { page = 1, limit = 50 } = {}) => {
    const response = await apiClient.get(`/conversations/sessions/${sessionId}`, {
      params: { page, limit },
    });
    return response.data?.data || response.data;
  },

  /**
   * Submits a synchronous message turn
   */
  submitMessage: async (sessionId, { message, idempotencyKey = null }) => {
    const response = await apiClient.post(`/conversations/sessions/${sessionId}/messages`, {
      message,
      idempotencyKey,
    });
    return response.data?.data || response.data;
  },

  /**
   * Lists organization conversation sessions
   */
  listSessions: async ({ agentId, status, page = 1, limit = 20 } = {}) => {
    const response = await apiClient.get('/conversations/sessions', {
      params: { agentId, status, page, limit },
    });
    return response.data?.data || response.data;
  },
};

export default conversationApi;

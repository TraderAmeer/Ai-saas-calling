import apiClient from '../../../lib/axios';

export const knowledgeApi = {
  // Knowledge Base CRUD
  listKnowledgeBases: async (params = {}) => {
    const response = await apiClient.get('/knowledge-bases', { params });
    return response.data.data;
  },

  getKnowledgeBaseById: async (id) => {
    const response = await apiClient.get(`/knowledge-bases/${id}`);
    return response.data.data.knowledgeBase;
  },

  createKnowledgeBase: async (data) => {
    const response = await apiClient.post('/knowledge-bases', data);
    return response.data.data.knowledgeBase;
  },

  updateKnowledgeBase: async (id, data) => {
    const response = await apiClient.patch(`/knowledge-bases/${id}`, data);
    return response.data.data.knowledgeBase;
  },

  deleteKnowledgeBase: async (id) => {
    const response = await apiClient.delete(`/knowledge-bases/${id}`);
    return response.data;
  },

  reconcileKnowledgeBase: async (id) => {
    const response = await apiClient.post(`/knowledge-bases/${id}/reconcile`);
    return response.data.data.knowledgeBase;
  },

  // Documents
  listDocuments: async (kbId, params = {}) => {
    const response = await apiClient.get(`/knowledge-bases/${kbId}/documents`, { params });
    return response.data.data;
  },

  uploadDocument: async (kbId, formData) => {
    const response = await apiClient.post(`/knowledge-bases/${kbId}/documents/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data.data;
  },

  ingestRawText: async (kbId, data) => {
    const response = await apiClient.post(`/knowledge-bases/${kbId}/documents/raw`, data);
    return response.data.data;
  },

  getDocumentById: async (kbId, docId) => {
    const response = await apiClient.get(`/knowledge-bases/${kbId}/documents/${docId}`);
    return response.data.data.document;
  },

  getDocumentChunks: async (kbId, docId, params = {}) => {
    const response = await apiClient.get(`/knowledge-bases/${kbId}/documents/${docId}/chunks`, { params });
    return response.data.data;
  },

  retryDocument: async (kbId, docId) => {
    const response = await apiClient.post(`/knowledge-bases/${kbId}/documents/${docId}/retry`);
    return response.data.data;
  },

  deleteDocument: async (kbId, docId) => {
    const response = await apiClient.delete(`/knowledge-bases/${kbId}/documents/${docId}`);
    return response.data;
  },

  // Semantic Retrieval Query
  semanticQuery: async (kbId, data) => {
    const response = await apiClient.post(`/knowledge-bases/${kbId}/query`, data);
    return response.data.data;
  },
};

export default knowledgeApi;

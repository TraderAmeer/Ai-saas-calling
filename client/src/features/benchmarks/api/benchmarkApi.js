import apiClient from '../../../lib/axios';

export const benchmarkApi = {
  getReports: async (params = {}) => {
    const res = await apiClient.get('/benchmarks', { params });
    return res.data?.data?.reports || [];
  },

  getCertifiedCapacity: async (modelAlias = 'vocalis-7b-instruct') => {
    const res = await apiClient.get('/benchmarks/capacity', { params: { modelAlias } });
    return res.data?.data?.capacity || null;
  },

  getReportById: async (benchmarkId) => {
    const res = await apiClient.get(`/benchmarks/${benchmarkId}`);
    return res.data?.data?.report || null;
  },

  runBenchmark: async (payload = {}) => {
    const res = await apiClient.post('/benchmarks/run', payload);
    return res.data?.data?.report || null;
  },
};

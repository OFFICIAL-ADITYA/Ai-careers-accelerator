import { apiClient } from '../../lib/axios.js';

export async function fetchApplications(params = {}) {
  const response = await apiClient.get('/applications', { params });
  return response.data?.data?.applications || [];
}

export async function createApplication(payload) {
  const response = await apiClient.post('/applications', payload);
  return response.data?.data?.application;
}

export async function updateApplication(id, payload) {
  const response = await apiClient.patch(`/applications/${id}`, payload);
  return response.data?.data?.application;
}

export async function deleteApplication(id) {
  const response = await apiClient.delete(`/applications/${id}`);
  return response.data?.data;
}

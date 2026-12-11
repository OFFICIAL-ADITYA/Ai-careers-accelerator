import { aiRequestConfig, apiClient } from '../../lib/axios.js';

export async function fetchJobs(params = {}) {
  const response = await apiClient.get('/jobs', { params });
  return response.data?.data;
}

export async function fetchRecommendedJobs(params = {}) {
  const response = await apiClient.get('/jobs/recommended', { ...aiRequestConfig, params });
  return response.data?.data;
}

export async function fetchSavedJobs() {
  const response = await apiClient.get('/jobs/saved');
  return response.data?.data?.jobs || [];
}

export async function fetchJobDetail(jobId) {
  const response = await apiClient.get(`/jobs/${jobId}`, aiRequestConfig);
  return response.data?.data?.job;
}

export async function saveJob(jobId) {
  const response = await apiClient.post(`/jobs/${jobId}/save`);
  return response.data?.data;
}

export async function unsaveJob(jobId) {
  const response = await apiClient.delete(`/jobs/${jobId}/save`);
  return response.data?.data;
}

export async function syncLiveJobs(payload = {}) {
  const response = await apiClient.post('/jobs/sync', payload, aiRequestConfig);
  return response.data?.data;
}

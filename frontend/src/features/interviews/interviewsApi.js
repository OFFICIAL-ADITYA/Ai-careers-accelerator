import { aiRequestConfig, apiClient } from '../../lib/axios.js';

export async function createInterview(payload) {
  const response = await apiClient.post('/interviews', payload, aiRequestConfig);
  return response.data?.data;
}

export async function fetchInterviews() {
  const response = await apiClient.get('/interviews');
  return response.data?.data?.interviews || [];
}

export async function fetchInterviewDetail(id) {
  const response = await apiClient.get(`/interviews/${id}`);
  return response.data?.data;
}

export async function submitInterviewAnswer(id, payload) {
  const response = await apiClient.post(`/interviews/${id}/answer`, payload, aiRequestConfig);
  return response.data?.data;
}

export async function pauseInterview(id) {
  const response = await apiClient.post(`/interviews/${id}/pause`);
  return response.data?.data;
}

export async function resumeInterview(id) {
  const response = await apiClient.post(`/interviews/${id}/resume`);
  return response.data?.data;
}

export async function completeInterview(id) {
  const response = await apiClient.post(`/interviews/${id}/complete`, {}, aiRequestConfig);
  return response.data?.data;
}

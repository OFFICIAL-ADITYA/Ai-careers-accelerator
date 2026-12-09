import { apiClient } from '../../lib/axios.js';

export async function fetchCareerReadiness() {
  const response = await apiClient.get('/career-readiness');
  return response.data?.data;
}

export async function fetchReadinessHistory(limit = 30) {
  const response = await apiClient.get('/career-readiness/history', { params: { limit } });
  return response.data?.data?.history || [];
}

export async function recalculateCareerReadiness() {
  const response = await apiClient.post('/career-readiness/recalculate');
  return response.data?.data;
}

export async function fetchDashboardOverview() {
  const response = await apiClient.get('/users/me/dashboard');
  return response.data?.data;
}

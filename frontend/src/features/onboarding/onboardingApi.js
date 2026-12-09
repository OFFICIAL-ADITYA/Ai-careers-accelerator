import { apiClient } from '../../lib/axios.js';

export async function fetchCareerRoles() {
  const response = await apiClient.get('/skills/roles');
  return response.data?.data ?? [];
}

export async function submitOnboarding(payload) {
  const response = await apiClient.put('/users/me/onboarding', payload);
  return response.data?.data;
}

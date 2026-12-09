import { apiClient } from '../../lib/axios.js';

export async function fetchMyProfile() {
  const response = await apiClient.get('/users/me');
  return response.data?.data;
}

export async function updateMyProfile(payload) {
  const response = await apiClient.patch('/users/me/profile', payload);
  return response.data?.data;
}

export async function exportMyData() {
  const response = await apiClient.get('/users/me/export');
  return response.data?.data;
}

export async function deleteMyAccount(payload) {
  const response = await apiClient.delete('/users/me', { data: payload });
  return response.data;
}

import { apiClient } from '../../lib/axios.js';

export async function fetchAdminAnalytics() {
  const response = await apiClient.get('/admin/analytics/overview');
  return response.data?.data;
}

export async function fetchAdminUsers(params = {}) {
  const response = await apiClient.get('/admin/users', { params });
  return response.data?.data?.users || [];
}

export async function updateAdminUser(userId, payload) {
  const response = await apiClient.patch(`/admin/users/${userId}`, payload);
  return response.data?.data;
}

export async function fetchAdminFeedback(params = {}) {
  const response = await apiClient.get('/admin/feedback', { params });
  return response.data?.data?.feedback || [];
}

export async function updateAdminFeedback(id, payload) {
  const response = await apiClient.patch(`/admin/feedback/${id}`, payload);
  return response.data?.data;
}

export async function fetchAdminAuditLogs(params = {}) {
  const response = await apiClient.get('/admin/audit-logs', { params });
  return response.data?.data?.logs || [];
}

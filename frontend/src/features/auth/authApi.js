import { apiClient } from '../../lib/axios.js';

export async function registerUser(payload) {
  const response = await apiClient.post('/auth/register', payload);
  return response.data;
}

export async function verifyEmailToken(token) {
  const response = await apiClient.post('/auth/verify-email', { token });
  return response.data;
}

export async function resendVerificationEmail(email) {
  const response = await apiClient.post('/auth/resend-verification', { email });
  return response.data;
}

export async function loginUser(payload) {
  const response = await apiClient.post('/auth/login', payload);
  return response.data?.data;
}

export async function logoutUser() {
  const response = await apiClient.post('/auth/logout');
  return response.data;
}

export async function forgotPasswordRequest(email) {
  const response = await apiClient.post('/auth/forgot-password', { email });
  return response.data;
}

export async function resetPasswordConfirm(payload) {
  const response = await apiClient.post('/auth/reset-password', payload);
  return response.data;
}

export function extractApiErrorMessage(
  error,
  fallback = 'Something went wrong. Please try again.'
) {
  return error?.response?.data?.error?.message || error?.message || fallback;
}

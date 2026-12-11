import { aiRequestConfig, apiClient } from '../../lib/axios.js';

export async function fetchAssessments(params = {}) {
  const response = await apiClient.get('/assessments', { params });
  return response.data?.data?.assessments || [];
}

export async function startAssessment(assessmentId) {
  const response = await apiClient.post(`/assessments/${assessmentId}/start`, {}, aiRequestConfig);
  return response.data?.data;
}

export async function submitAssessmentAttempt(attemptId, payload) {
  const response = await apiClient.post(
    `/assessments/attempts/${attemptId}/submit`,
    payload,
    aiRequestConfig
  );
  return response.data?.data;
}

export async function fetchAssessmentHistory() {
  const response = await apiClient.get('/assessments/attempts/history');
  return response.data?.data?.attempts || [];
}

export async function fetchAssessmentAttemptDetail(attemptId) {
  const response = await apiClient.get(`/assessments/attempts/${attemptId}`);
  return response.data?.data;
}

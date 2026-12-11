import { aiRequestConfig, apiClient } from '../../lib/axios.js';

export async function fetchResumes() {
  const response = await apiClient.get('/resumes');
  return response.data?.data?.resumes || [];
}

export async function uploadResume({
  file,
  title,
  jobDescriptionText,
  targetRoleId,
  idempotencyKey,
}) {
  const formData = new FormData();
  formData.append('file', file);
  if (title && title.trim()) {
    formData.append('title', title.trim());
  }
  if (jobDescriptionText && jobDescriptionText.trim()) {
    formData.append('jobDescriptionText', jobDescriptionText.trim());
  }
  if (targetRoleId) {
    formData.append('targetRoleId', targetRoleId);
  }

  const response = await apiClient.post('/resumes/upload', formData, {
    ...aiRequestConfig,
    headers: {
      'Content-Type': 'multipart/form-data',
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
  });
  return response.data?.data;
}

export async function fetchResumeAnalysis(resumeId) {
  const response = await apiClient.get(`/resumes/${resumeId}/analysis`);
  return response.data?.data;
}

export async function fetchResumeDetail(resumeId) {
  const response = await apiClient.get(`/resumes/${resumeId}`);
  return response.data?.data?.resume;
}

export async function reanalyzeResume(resumeId, payload) {
  const response = await apiClient.post(`/resumes/${resumeId}/analyze`, payload, aiRequestConfig);
  return response.data?.data;
}

export async function compareResumes(baseId, targetId) {
  const response = await apiClient.get('/resumes/compare', {
    params: { baseId, targetId },
  });
  return response.data?.data;
}

export async function deleteResume(resumeId) {
  const response = await apiClient.delete(`/resumes/${resumeId}`);
  return response.data?.data;
}

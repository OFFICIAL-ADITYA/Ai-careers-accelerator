import { aiRequestConfig, apiClient } from '../../lib/axios.js';

export async function fetchCanonicalSkills(params = {}) {
  const response = await apiClient.get('/skills', { params });
  return response.data?.data?.skills || [];
}

export async function fetchSkillRoles(params = {}) {
  const response = await apiClient.get('/skills/roles', { params });
  const payload = response.data?.data;
  return Array.isArray(payload) ? payload : payload?.roles || [];
}

export async function fetchMySkills() {
  const response = await apiClient.get('/skills/my-skills');
  return response.data?.data?.skills || [];
}

export async function upsertMySkill(payload) {
  const response = await apiClient.post('/skills/my-skills', payload);
  return response.data?.data?.skill;
}

export async function deleteMySkill(skillId) {
  const response = await apiClient.delete(`/skills/my-skills/${skillId}`);
  return response.data?.data;
}

export async function runSkillGapAnalysis(careerRoleId) {
  const response = await apiClient.post('/skills/gap-analysis', { careerRoleId }, aiRequestConfig);
  return response.data?.data;
}

export async function fetchSkillGapAnalysis(roleId) {
  const response = await apiClient.get(`/skills/gap-analysis/${roleId}`);
  return response.data?.data;
}

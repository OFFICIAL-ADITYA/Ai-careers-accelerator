import { apiClient } from '../../lib/axios.js';

export async function generateRoadmap(payload) {
  const response = await apiClient.post('/roadmaps/generate', payload);
  return response.data?.data;
}

export async function fetchActiveRoadmap() {
  const response = await apiClient.get('/roadmaps/active');
  return response.data?.data;
}

export async function toggleRoadmapTask(roadmapId, taskId, isCompleted) {
  const response = await apiClient.patch(`/roadmaps/${roadmapId}/tasks/${taskId}`, {
    isCompleted,
  });
  return response.data?.data;
}

export async function recalibrateRoadmap(roadmapId) {
  const response = await apiClient.post(`/roadmaps/${roadmapId}/recalibrate`);
  return response.data?.data;
}

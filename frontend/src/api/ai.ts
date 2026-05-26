import api from './client';
import type { Timeline, ApiResponse } from '@video-engine/shared';

export async function generateTimeline(projectId: string, data: { topic?: string; productInfo?: string }): Promise<ApiResponse<Timeline>> {
  return api.post(`/projects/${projectId}/generate`, data);
}

export async function aiEdit(projectId: string, instruction: string): Promise<ApiResponse<{ timeline: Timeline; changes: string[] }>> {
  return api.post(`/projects/${projectId}/ai-edit`, { instruction });
}

export async function getTimeline(projectId: string): Promise<ApiResponse<Timeline>> {
  return api.get(`/projects/${projectId}/timeline`);
}

export async function updateTimeline(projectId: string, timeline: Timeline): Promise<ApiResponse<Timeline>> {
  return api.put(`/projects/${projectId}/timeline`, timeline);
}

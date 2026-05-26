import api from './client';
import type { ApiResponse } from '@video-engine/shared';

export async function startComposition(projectId: string, outputSettings?: object): Promise<ApiResponse<{ jobId: string }>> {
  return api.post(`/projects/${projectId}/compose`, { outputSettings });
}

import api from './client';
import type { StructuralPattern, ApiResponse } from '@video-engine/shared';

export async function startAnalysis(projectId: string): Promise<ApiResponse<{ jobId: string }>> {
  return api.post(`/projects/${projectId}/analyze`);
}

export async function getAnalysisStatus(projectId: string): Promise<ApiResponse<{ status: string; structure?: StructuralPattern }>> {
  return api.get(`/projects/${projectId}/analysis`);
}

export async function getStructure(projectId: string): Promise<ApiResponse<StructuralPattern>> {
  return api.get(`/projects/${projectId}/structure`);
}

export async function updateStructure(projectId: string, structure: StructuralPattern): Promise<ApiResponse<StructuralPattern>> {
  return api.put(`/projects/${projectId}/structure`, structure);
}

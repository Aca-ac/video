import api from './client';
import type { Project, ApiResponse } from '@video-engine/shared';

export async function listProjects(): Promise<ApiResponse<Project[]>> {
  return api.get('/projects');
}

export async function createProject(name: string, description?: string): Promise<ApiResponse<Project>> {
  return api.post('/projects', { name, description });
}

export async function getProject(id: string): Promise<ApiResponse<Project>> {
  return api.get(`/projects/${id}`);
}

export async function deleteProject(id: string): Promise<ApiResponse<void>> {
  return api.delete(`/projects/${id}`);
}

export async function uploadVideo(projectId: string, file: File, onProgress?: (p: number) => void): Promise<ApiResponse<Project>> {
  const formData = new FormData();
  formData.append('video', file);
  return api.post(`/projects/${projectId}/upload`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (e: any) => {
      if (e.total && onProgress) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    },
    timeout: 600000,
  });
}

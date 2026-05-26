import type { StructuralPattern } from './structure.js';
import type { Timeline } from './timeline.js';
import type { Project, ProjectStatus } from './project.js';

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface AnalysisOptions {
  extractSubtitles: boolean;
  detectBeats: boolean;
  analyzeFrames: boolean;
  language: 'zh' | 'en' | 'auto';
}

export interface AnalysisProgress {
  jobId: string;
  projectId: string;
  status: 'pending' | 'running' | 'completed' | 'error';
  currentStage: string;
  stages: {
    name: string;
    status: 'pending' | 'running' | 'completed' | 'error';
    progress: number;
  }[];
  error?: string;
}

export interface GenerateRequest {
  topic: string;
  productInfo: string;
  materials: string[];
  style?: string;
  constraints?: string;
}

export interface AIEditRequest {
  instruction: string;
  currentTimeline: Timeline;
}

export interface ComposeRequest {
  timelineId: string;
  outputSettings: {
    width: number;
    height: number;
    fps: number;
    quality: 'low' | 'medium' | 'high';
    format: 'mp4' | 'mov';
  };
}

export interface JobStatus {
  id: string;
  type: 'analysis' | 'composition' | 'generation';
  projectId: string;
  status: 'pending' | 'running' | 'completed' | 'error';
  progress: number;
  message: string;
  result?: unknown;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

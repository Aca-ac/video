export type ProjectStatus = 'created' | 'uploading' | 'uploaded' | 'analyzing' | 'analyzed' | 'editing' | 'composing' | 'completed' | 'error';

export interface VideoMetadata {
  id: string;
  filename: string;
  path: string;
  duration: number;
  fps: number;
  width: number;
  height: number;
  codec: string;
  hasAudio: boolean;
  audioCodec: string | null;
  sampleRate: number | null;
  fileSize: number;
  thumbnailPath: string | null;
}

export interface Material {
  id: string;
  type: 'video' | 'image' | 'audio' | 'text';
  filename: string;
  path: string;
  duration?: number;
  width?: number;
  height?: number;
  fileSize: number;
  description?: string;
  tags: string[];
  createdAt: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  status: ProjectStatus;
  sampleVideo: VideoMetadata | null;
  materials: Material[];
  structureId: string | null;
  currentTimelineId: string | null;
  createdAt: string;
  updatedAt: string;
}

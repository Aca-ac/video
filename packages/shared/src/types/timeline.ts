import type { SegmentType, SubtitleStyle } from './structure.js';

export type TransitionType = 'cut' | 'fade' | 'dissolve' | 'wipe-left' | 'wipe-right' | 'zoom-in' | 'zoom-out' | 'slide' | 'glitch';

export interface TransitionConfig {
  type: TransitionType;
  duration: number;
  easing?: 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out';
}

export interface TimelineSegment {
  id: string;
  trackId: string;
  startTime: number;
  endTime: number;
  sourceRef: string;
  sourceStartTime: number;
  sourceEndTime: number;
  transitionIn: TransitionConfig | null;
  transitionOut: TransitionConfig | null;
  subtitleText?: string;
  subtitleStyle?: Partial<SubtitleStyle>;
  overlayType?: 'text' | 'image' | 'emoji' | 'sticker' | 'shape';
  overlayContent?: string;
  position?: { x: number; y: number; w: number; h: number };
  opacity?: number;
  structureRole: SegmentType;
}

export interface Track {
  id: string;
  type: 'video' | 'audio' | 'subtitle' | 'overlay';
  name: string;
  segments: TimelineSegment[];
  volume: number;
  muted: boolean;
}

export interface Timeline {
  id: string;
  projectId: string;
  version: number;
  name: string;
  duration: number;
  fps: number;
  resolution: { width: number; height: number };
  tracks: Track[];
  createdAt: string;
  updatedAt: string;
}

export interface TimelineVersion {
  id: string;
  timelineId: string;
  version: number;
  name: string;
  description: string;
  timeline: Timeline;
  createdAt: string;
}

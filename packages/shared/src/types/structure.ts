export type SegmentType =
  | 'hook'
  | 'problem'
  | 'transition'
  | 'product-show'
  | 'proof'
  | 'explanation'
  | 'comparison'
  | 'benefit'
  | 'urgency'
  | 'cta'
  | 'branding'
  | 'outro';

export type Tone = 'energetic' | 'calm' | 'urgent' | 'emotional' | 'authoritative' | 'playful';

export interface VisualElement {
  type: 'text-overlay' | 'product-shot' | 'person' | 'animation' | 'split-screen' | 'zoom-effect' | 'bg-change';
  description: string;
  position: 'full' | 'top' | 'bottom' | 'left' | 'right' | 'center';
  appearsAt: number;
  duration: number;
}

export interface SellingPoint {
  text: string;
  category: 'functionality' | 'quality' | 'price' | 'emotion' | 'social-proof' | 'comparison';
  emphasis: 'subtle' | 'moderate' | 'strong';
}

export interface StructureSegment {
  id: string;
  type: SegmentType;
  startTime: number;
  endTime: number;
  duration: number;
  role: string;
  visualDescription: string;
  transcript: string;
  tone: Tone;
  cutCount: number;
  avgShotDuration: number;
  musicIntensity: number;
  beatAligned: boolean;
  visualElements: VisualElement[];
  sellingPoints: SellingPoint[];
}

export interface AudioProfile {
  bpm: number | null;
  beatTimestamps: number[];
  downbeatTimestamps: number[];
  energyProfile: { time: number; energy: number }[];
  hasVoiceover: boolean;
  hasMusic: boolean;
  hasAmbient: boolean;
  voiceGender: 'male' | 'female' | 'unknown' | 'none';
  musicGenre: string | null;
  musicMood: string | null;
}

export interface SubtitleStyle {
  fontFamily: string;
  fontSize: number;
  color: string;
  outlineColor: string;
  position: 'bottom' | 'top' | 'center' | 'dynamic';
  hasAnimation: boolean;
  animationType: string | null;
  keywords: string[];
  emphasisColor: string | null;
}

export interface PacingProfile {
  overall: 'fast' | 'medium' | 'slow';
  avgCutInterval: number;
  cutAcceleration: number;
  pauseLocations: number[];
  rhythmPattern: 'consistent' | 'accelerating' | 'variable' | 'slow-start-fast-end';
}

export interface PackagingStyle {
  hasBorder: boolean;
  borderColor: string | null;
  hasWatermark: boolean;
  watermarkPosition: string | null;
  hasEndCard: boolean;
  endCardDuration: number | null;
  aspectRatio: '9:16' | '16:9' | '1:1' | '4:5';
  bgBlurAmount: number | null;
}

export interface StructuralPattern {
  id: string;
  sourceVideoId: string;
  totalDuration: number;
  fps: number;
  resolution: { width: number; height: number };
  segments: StructureSegment[];
  audioProfile: AudioProfile;
  subtitleStyle: SubtitleStyle;
  pacing: PacingProfile;
  packaging: PackagingStyle;
}

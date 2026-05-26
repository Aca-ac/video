import { v4 as uuid } from 'uuid';
import { chatJSON } from './llm.js';
import { STRUCTURE_ANALYSIS_SYSTEM, buildStructureAnalysisPrompt } from './prompts.js';
import type { StructuralPattern, StructureSegment, AudioProfile, SubtitleStyle, PacingProfile, PackagingStyle } from '@video-engine/shared';
import type { FrameAnalysis } from './vision.js';
import type { SubtitleSegment } from '../media/subtitleExtract.js';
import type { BeatInfo } from '../media/beatDetect.js';

export interface AnalysisInput {
  duration: number;
  fps: number;
  width: number;
  height: number;
  sceneChanges: { timestamp: number }[];
  subtitles: SubtitleSegment[];
  frameDescriptions: FrameAnalysis[];
  beatInfo: BeatInfo | null;
}

export async function assembleStructure(
  input: AnalysisInput,
  sourceVideoId: string
): Promise<StructuralPattern> {
  const prompt = buildStructureAnalysisPrompt({
    duration: input.duration,
    width: input.width,
    height: input.height,
    fps: input.fps,
    sceneChanges: input.sceneChanges,
    subtitles: input.subtitles.map(s => ({ start: s.start, end: s.end, text: s.text })),
    frameDescriptions: input.frameDescriptions.map(f => ({
      timestamp: f.timestamp,
      description: f.description,
      sceneType: f.sceneType,
      emotion: f.emotion,
      hasText: f.hasText,
      textContent: f.textContent,
    })),
    beats: input.beatInfo?.beats || [],
    bpm: input.beatInfo?.bpm || null,
  });

  let result: any;

  try {
    result = await chatJSON([
      { role: 'system', content: STRUCTURE_ANALYSIS_SYSTEM },
      { role: 'user', content: prompt },
    ], { temperature: 0.2, maxTokens: 4096 });
  } catch (err) {
    console.warn('LLM structure assembly failed, using fallback:', err);
    return generateFallbackStructure(input, sourceVideoId);
  }

  // Parse LLM response into StructuralPattern
  const segments: StructureSegment[] = (result.segments || []).map((seg: any) => ({
    id: seg.id || uuid(),
    type: seg.type || 'hook',
    startTime: seg.startTime ?? 0,
    endTime: seg.endTime ?? input.duration,
    duration: seg.duration ?? (seg.endTime ?? input.duration) - (seg.startTime ?? 0),
    role: seg.role || '',
    visualDescription: seg.visualDescription || '',
    transcript: seg.transcript || '',
    tone: seg.tone || 'calm',
    cutCount: seg.cutCount ?? 0,
    avgShotDuration: seg.avgShotDuration ?? 1,
    musicIntensity: seg.musicIntensity ?? 0.5,
    beatAligned: seg.beatAligned ?? false,
    visualElements: seg.visualElements || [],
    sellingPoints: seg.sellingPoints || [],
  }));

  // Ensure segments cover full duration
  if (segments.length === 0) {
    segments.push(...generateFallbackStructure(input, sourceVideoId).segments);
  }

  const subtitleStyle: SubtitleStyle = {
    fontFamily: result.subtitleStyle?.fontFamily || 'sans-serif',
    fontSize: result.subtitleStyle?.fontSize || 0.05,
    color: result.subtitleStyle?.color || '#FFFFFF',
    outlineColor: result.subtitleStyle?.outlineColor || '#000000',
    position: result.subtitleStyle?.position || 'bottom',
    hasAnimation: result.subtitleStyle?.hasAnimation || false,
    animationType: result.subtitleStyle?.animationType || null,
    keywords: result.subtitleStyle?.keywords || [],
    emphasisColor: result.subtitleStyle?.emphasisColor || null,
  };

  const pacing: PacingProfile = {
    overall: result.pacing?.overall || 'medium',
    avgCutInterval: result.pacing?.avgCutInterval || input.duration / segments.length,
    cutAcceleration: result.pacing?.cutAcceleration || 0,
    pauseLocations: result.pacing?.pauseLocations || [],
    rhythmPattern: result.pacing?.rhythmPattern || 'consistent',
  };

  const audioProfile: AudioProfile = {
    bpm: input.beatInfo?.bpm || null,
    beatTimestamps: input.beatInfo?.beats || [],
    downbeatTimestamps: input.beatInfo?.downbeats || [],
    energyProfile: input.beatInfo?.energyProfile || [],
    hasVoiceover: input.subtitles.length > 0,
    hasMusic: (input.beatInfo?.bpm ?? 0) > 0,
    hasAmbient: false,
    voiceGender: 'unknown',
    musicGenre: null,
    musicMood: null,
  };

  const packaging: PackagingStyle = {
    hasBorder: false,
    borderColor: null,
    hasWatermark: false,
    watermarkPosition: null,
    hasEndCard: false,
    endCardDuration: null,
    aspectRatio: input.width > input.height ? '16:9' : '9:16',
    bgBlurAmount: null,
  };

  return {
    id: uuid(),
    sourceVideoId,
    totalDuration: input.duration,
    fps: input.fps,
    resolution: { width: input.width, height: input.height },
    segments,
    audioProfile,
    subtitleStyle,
    pacing,
    packaging,
  };
}

function generateFallbackStructure(input: AnalysisInput, sourceVideoId: string): StructuralPattern {
  const duration = input.duration;
  const segments: StructureSegment[] = [];

  // Simple heuristic: hook (first 3s), middle content, outro (last 3s)
  const hookEnd = Math.min(3, duration * 0.1);
  const outroStart = Math.max(duration - 3, duration * 0.9);

  segments.push({
    id: uuid(),
    type: 'hook',
    startTime: 0,
    endTime: hookEnd,
    duration: hookEnd,
    role: '开场吸引注意力',
    visualDescription: '视频开头画面',
    transcript: input.subtitles.filter(s => s.start < hookEnd).map(s => s.text).join(' '),
    tone: 'energetic',
    cutCount: input.sceneChanges.filter(s => s.timestamp < hookEnd).length,
    avgShotDuration: hookEnd / Math.max(1, input.sceneChanges.filter(s => s.timestamp < hookEnd).length),
    musicIntensity: 0.7,
    beatAligned: false,
    visualElements: [],
    sellingPoints: [],
  });

  if (hookEnd < outroStart) {
    segments.push({
      id: uuid(),
      type: 'product-show',
      startTime: hookEnd,
      endTime: outroStart,
      duration: outroStart - hookEnd,
      role: '主要内容展示',
      visualDescription: '产品/内容展示',
      transcript: input.subtitles.filter(s => s.start >= hookEnd && s.end <= outroStart).map(s => s.text).join(' '),
      tone: 'calm',
      cutCount: input.sceneChanges.filter(s => s.timestamp >= hookEnd && s.timestamp <= outroStart).length,
      avgShotDuration: (outroStart - hookEnd) / Math.max(1, input.sceneChanges.filter(s => s.timestamp >= hookEnd && s.timestamp <= outroStart).length),
      musicIntensity: 0.5,
      beatAligned: false,
      visualElements: [],
      sellingPoints: [],
    });
  }

  segments.push({
    id: uuid(),
    type: 'cta',
    startTime: outroStart,
    endTime: duration,
    duration: duration - outroStart,
    role: '结尾引导行动',
    visualDescription: '结尾画面',
    transcript: input.subtitles.filter(s => s.start >= outroStart).map(s => s.text).join(' '),
    tone: 'energetic',
    cutCount: input.sceneChanges.filter(s => s.timestamp >= outroStart).length,
    avgShotDuration: (duration - outroStart) / Math.max(1, input.sceneChanges.filter(s => s.timestamp >= outroStart).length),
    musicIntensity: 0.6,
    beatAligned: false,
    visualElements: [],
    sellingPoints: [],
  });

  return {
    id: uuid(),
    sourceVideoId,
    totalDuration: duration,
    fps: input.fps,
    resolution: { width: input.width, height: input.height },
    segments,
    audioProfile: {
      bpm: input.beatInfo?.bpm || null,
      beatTimestamps: input.beatInfo?.beats || [],
      downbeatTimestamps: input.beatInfo?.downbeats || [],
      energyProfile: input.beatInfo?.energyProfile || [],
      hasVoiceover: input.subtitles.length > 0,
      hasMusic: (input.beatInfo?.bpm ?? 0) > 0,
      hasAmbient: false,
      voiceGender: 'unknown',
      musicGenre: null,
      musicMood: null,
    },
    subtitleStyle: {
      fontFamily: 'sans-serif',
      fontSize: 0.05,
      color: '#FFFFFF',
      outlineColor: '#000000',
      position: 'bottom',
      hasAnimation: false,
      animationType: null,
      keywords: [],
      emphasisColor: null,
    },
    pacing: {
      overall: 'medium',
      avgCutInterval: duration / segments.length,
      cutAcceleration: 0,
      pauseLocations: [],
      rhythmPattern: 'consistent',
    },
    packaging: {
      hasBorder: false,
      borderColor: null,
      hasWatermark: false,
      watermarkPosition: null,
      hasEndCard: false,
      endCardDuration: null,
      aspectRatio: input.width > input.height ? '16:9' : '9:16',
      bgBlurAmount: null,
    },
  };
}

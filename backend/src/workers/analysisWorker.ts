import path from 'path';
import fs from 'fs/promises';
import { FileManager } from '../services/storage/fileManager.js';
import { probeVideo } from '../services/media/videoProbe.js';
import { extractAudio } from '../services/media/ffmpeg.js';
import { extractSceneChangeFrames } from '../services/media/frameExtract.js';
import { detectSceneChanges } from '../services/media/sceneDetect.js';
import { extractSubtitles } from '../services/media/subtitleExtract.js';
import { detectBeats } from '../services/media/beatDetect.js';
import { analyzeFrames } from '../services/ai/vision.js';
import { assembleStructure } from '../services/ai/structureParser.js';
import type { Project, StructuralPattern, AnalysisProgress } from '@video-engine/shared';

export type ProgressCallback = (progress: AnalysisProgress) => void;

export async function runFullAnalysis(
  projectDir: string,
  project: Project,
  onProgress?: ProgressCallback
): Promise<StructuralPattern> {
  const videoPath = project.sampleVideo!.path;
  const jobId = FileManager.generateId();

  const progress: AnalysisProgress = {
    jobId,
    projectId: project.id,
    status: 'running',
    currentStage: 'probe',
    stages: [
      { name: 'probe', status: 'running', progress: 0 },
      { name: 'extract', status: 'pending', progress: 0 },
      { name: 'subtitles', status: 'pending', progress: 0 },
      { name: 'beats', status: 'pending', progress: 0 },
      { name: 'vision', status: 'pending', progress: 0 },
      { name: 'assemble', status: 'pending', progress: 0 },
    ],
  };

  const notify = () => onProgress?.({ ...progress });

  try {
    // Stage 1: Probe video metadata
    progress.stages[0].status = 'running';
    notify();

    const probe = await probeVideo(videoPath);

    progress.stages[0].status = 'completed';
    progress.stages[0].progress = 100;
    progress.currentStage = 'extract';
    notify();

    // Stage 2: Extract audio + detect scene changes (parallel)
    progress.stages[1].status = 'running';
    notify();

    const audioDir = path.join(projectDir, 'audio');
    const framesDir = path.join(projectDir, 'frames');
    const audioPath = path.join(audioDir, 'audio.wav');

    await fs.mkdir(audioDir, { recursive: true });
    await fs.mkdir(framesDir, { recursive: true });

    const [sceneChanges, _] = await Promise.all([
      detectSceneChanges(videoPath),
      extractAudio(videoPath, audioPath),
    ]);

    progress.stages[1].status = 'completed';
    progress.stages[1].progress = 100;
    progress.currentStage = 'subtitles';
    notify();

    // Stage 3: Extract subtitles
    progress.stages[2].status = 'running';
    notify();

    const subtitleResult = await extractSubtitles(audioPath, 'zh');

    const subtitlePath = path.join(projectDir, 'subtitles', 'subtitles.json');
    await fs.mkdir(path.dirname(subtitlePath), { recursive: true });
    await FileManager.writeJson(subtitlePath, subtitleResult);

    progress.stages[2].status = 'completed';
    progress.stages[2].progress = 100;
    progress.currentStage = 'beats';
    notify();

    // Stage 4: Detect beats
    progress.stages[3].status = 'running';
    notify();

    let beatInfo = null;
    try {
      beatInfo = await detectBeats(audioPath);
    } catch (err) {
      console.warn('Beat detection failed:', err);
    }

    progress.stages[3].status = 'completed';
    progress.stages[3].progress = 100;
    progress.currentStage = 'vision';
    notify();

    // Stage 5: Vision analysis (extract frames + analyze)
    progress.stages[4].status = 'running';
    notify();

    // Extract frames at key timestamps
    const frameTimestamps: number[] = [];
    // Scene change frames
    sceneChanges.forEach(sc => frameTimestamps.push(sc.timestamp));
    // Regular interval frames (every 2 seconds)
    for (let t = 0; t < probe.duration; t += 2) {
      if (!frameTimestamps.some(ft => Math.abs(ft - t) < 0.5)) {
        frameTimestamps.push(t);
      }
    }
    frameTimestamps.sort((a, b) => a - b);

    // Limit to ~20 frames max
    const limitedTimestamps = frameTimestamps.length > 20
      ? frameTimestamps.filter((_, i) => i % Math.ceil(frameTimestamps.length / 20) === 0)
      : frameTimestamps;

    // Extract frames using ffmpeg
    const frames = await extractFramesFromTimestamps(videoPath, limitedTimestamps, framesDir);

    // Analyze with vision API
    const frameAnalyses = await analyzeFrames(frames);

    progress.stages[4].status = 'completed';
    progress.stages[4].progress = 100;
    progress.currentStage = 'assemble';
    notify();

    // Stage 6: Assemble structure with LLM
    progress.stages[5].status = 'running';
    notify();

    const structure = await assembleStructure({
      duration: probe.duration,
      fps: probe.fps,
      width: probe.width,
      height: probe.height,
      sceneChanges: sceneChanges.map(s => ({ timestamp: s.timestamp })),
      subtitles: subtitleResult.segments,
      frameDescriptions: frameAnalyses,
      beatInfo,
    }, project.sampleVideo!.id);

    progress.stages[5].status = 'completed';
    progress.stages[5].progress = 100;
    progress.status = 'completed';
    progress.currentStage = 'done';
    notify();

    return structure;

  } catch (err) {
    progress.status = 'error';
    progress.error = err instanceof Error ? err.message : 'Unknown error';
    const currentStage = progress.stages.find(s => s.status === 'running');
    if (currentStage) {
      currentStage.status = 'error';
    }
    notify();
    throw err;
  }
}

import { v4 as uuid } from 'uuid';

async function extractFramesFromTimestamps(
  videoPath: string,
  timestamps: number[],
  outputDir: string
): Promise<{ timestamp: number; path: string }[]> {
  const { ffmpeg } = await import('../services/media/ffmpeg.js');
  const frames: { timestamp: number; path: string }[] = [];

  for (let i = 0; i < timestamps.length; i++) {
    const ts = timestamps[i];
    const filename = `frame_${String(i).padStart(4, '0')}.jpg`;
    const outputPath = path.join(outputDir, filename);

    await new Promise<void>((resolve, reject) => {
      ffmpeg(videoPath)
        .seekInput(ts)
        .outputOptions('-vframes', '1')
        .outputOptions('-q:v', '2')
        .output(outputPath)
        .on('end', () => resolve())
        .on('error', (err: Error) => reject(err))
        .run();
    });

    frames.push({ timestamp: ts, path: outputPath });
  }

  return frames;
}

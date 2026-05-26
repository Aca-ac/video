import path from 'path';
import fs from 'fs/promises';
import { ffmpeg } from '../media/ffmpeg.js';
import { compileTimeline, compileSimpleCopy } from './compiler.js';
import { generateAssFile } from './subtitles.js';
import { mixAudioTracks } from './audioMix.js';
import { FileManager } from '../storage/fileManager.js';
import type { Timeline, Project } from '@video-engine/shared';

export interface ComposeOptions {
  width?: number;
  height?: number;
  fps?: number;
  quality?: 'low' | 'medium' | 'high';
  format?: 'mp4' | 'mov';
}

export async function composeVideo(
  timeline: Timeline,
  project: Project,
  projectDir: string,
  options: ComposeOptions = {}
): Promise<string> {
  const {
    width = timeline.resolution.width,
    height = timeline.resolution.height,
    fps = timeline.fps,
    quality = 'medium',
    format = 'mp4',
  } = options;

  const outputDir = path.join(projectDir, 'output');
  await fs.mkdir(outputDir, { recursive: true });

  const outputPath = path.join(outputDir, `composed_${Date.now()}.${format}`);

  // Find video track
  const videoTrack = timeline.tracks.find(t => t.type === 'video');
  const subtitleTrack = timeline.tracks.find(t => t.type === 'subtitle');
  const audioTracks = timeline.tracks.filter(t => t.type === 'audio');

  if (!videoTrack) {
    throw new Error('No video track found in timeline');
  }

  // Check if we have actual material sources or just use the sample video
  const hasMaterials = videoTrack.segments.some(s => s.sourceRef);

  try {
    if (!hasMaterials && project.sampleVideo) {
      // Simple case: use the sample video, possibly with subtitle overlay
      await composeSimpleVideo(
        project.sampleVideo.path,
        outputPath,
        timeline,
        subtitleTrack,
        projectDir,
        { width, height, fps, quality }
      );
    } else {
      // Full composition with multiple sources
      await composeMultiSource(
        timeline,
        videoTrack,
        subtitleTrack,
        project,
        projectDir,
        outputPath,
        { width, height, fps, quality }
      );
    }
  } catch (err) {
    // Clean up failed output file
    try { await fs.unlink(outputPath); } catch {}
    throw err;
  }

  return outputPath;
}

async function composeSimpleVideo(
  sourcePath: string,
  outputPath: string,
  timeline: Timeline,
  subtitleTrack: any,
  projectDir: string,
  options: { width: number; height: number; fps: number; quality: string }
): Promise<void> {
  const { width, height, fps, quality } = options;

  // Generate ASS subtitles if we have a subtitle track
  let assPath: string | null = null;
  if (subtitleTrack && subtitleTrack.segments.length > 0) {
    try {
      const assContent = generateAssFile(timeline, subtitleTrack);
      assPath = path.join(projectDir, 'subtitles', 'generated.ass');
      await fs.mkdir(path.dirname(assPath), { recursive: true });
      await fs.writeFile(assPath, assContent, 'utf-8');
      // Verify file exists
      await fs.access(assPath);
      console.log('ASS subtitle file created:', assPath);
    } catch (err) {
      console.warn('Failed to create ASS subtitle file, skipping subtitles:', err);
      assPath = null;
    }
  }

  const crf = quality === 'high' ? 18 : quality === 'medium' ? 23 : 28;

  await new Promise<void>((resolve, reject) => {
    let cmd = ffmpeg(sourcePath);

    const filters: string[] = [];

    // Scale to target resolution
    filters.push(`scale=${width}:${height}:force_original_aspect_ratio=decrease`);
    filters.push(`pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2`);

    // Add subtitles if available
    if (assPath) {
      // Escape Windows path: replace \ with /, then escape the : after drive letter
      const escapedPath = assPath.replace(/\\/g, '/').replace(/^([A-Za-z]):/, '$1\\:');
      filters.push(`subtitles='${escapedPath}'`);
    }

    if (filters.length > 0) {
      cmd = cmd.outputOptions('-vf', filters.join(','));
    }

    cmd
      .outputOptions('-r', fps.toString())
      .outputOptions('-c:v', 'libx264')
      .outputOptions('-crf', crf.toString())
      .outputOptions('-preset', 'medium')
      .outputOptions('-c:a', 'aac')
      .outputOptions('-b:a', '128k')
      .outputOptions('-movflags', '+faststart')
      .output(outputPath)
      .on('start', (cmdLine: string) => console.log('FFmpeg:', cmdLine))
      .on('stderr', (line: string) => console.log('FFmpeg stderr:', line))
      .on('end', () => resolve())
      .on('error', (err: Error) => reject(new Error(`Composition failed: ${err.message}`)))
      .run();
  });
}

async function composeMultiSource(
  timeline: Timeline,
  videoTrack: any,
  subtitleTrack: any,
  project: Project,
  projectDir: string,
  outputPath: string,
  options: { width: number; height: number; fps: number; quality: string }
): Promise<void> {
  const { width, height, fps, quality } = options;
  const crf = quality === 'high' ? 18 : quality === 'medium' ? 23 : 28;

  // Build material paths map
  const materialPaths = new Map<string, string>();
  for (const mat of project.materials) {
    materialPaths.set(mat.id, mat.path);
  }

  // Compile timeline into FFmpeg filter graph
  const compilation = compileTimeline(timeline, videoTrack, materialPaths);

  // If no inputs, use sample video
  if (compilation.inputs.length === 0 && project.sampleVideo) {
    compilation.inputs.push(project.sampleVideo.path);
  }

  // Generate ASS subtitles
  let assPath: string | null = null;
  if (subtitleTrack && subtitleTrack.segments.length > 0) {
    try {
      const assContent = generateAssFile(timeline, subtitleTrack);
      assPath = path.join(projectDir, 'subtitles', 'generated.ass');
      await fs.mkdir(path.dirname(assPath), { recursive: true });
      await fs.writeFile(assPath, assContent, 'utf-8');
      await fs.access(assPath);
      console.log('ASS subtitle file created:', assPath);
    } catch (err) {
      console.warn('Failed to create ASS subtitle file, skipping subtitles:', err);
      assPath = null;
    }
  }

  await new Promise<void>((resolve, reject) => {
    let cmd = ffmpeg();

    // Add all inputs
    for (const input of compilation.inputs) {
      cmd = cmd.input(input);
    }

    // Build full filter complex
    let filterComplex = compilation.filterComplex;

    // Add subtitle overlay to the output
    if (assPath) {
      const escapedPath = assPath.replace(/\\/g, '/').replace(/^([A-Za-z]):/, '$1\\:');
      // Apply subtitle to the final video output
      filterComplex += `;${compilation.outputMap[0]}subtitles='${escapedPath}'[vfinal]`;
      compilation.outputMap[0] = '[vfinal]';
    }

    if (filterComplex) {
      cmd = cmd.complexFilter(filterComplex);
    }

    // Map outputs
    for (const map of compilation.outputMap) {
      cmd = cmd.outputOptions('-map', map);
    }

    cmd
      .outputOptions('-r', fps.toString())
      .outputOptions('-c:v', 'libx264')
      .outputOptions('-crf', crf.toString())
      .outputOptions('-preset', 'medium')
      .outputOptions('-c:a', 'aac')
      .outputOptions('-b:a', '128k')
      .outputOptions('-movflags', '+faststart')
      .output(outputPath)
      .on('start', (cmdLine: string) => console.log('FFmpeg:', cmdLine))
      .on('stderr', (line: string) => console.log('FFmpeg stderr:', line))
      .on('end', () => resolve())
      .on('error', (err: Error) => reject(new Error(`Multi-source composition failed: ${err.message}`)))
      .run();
  });
}

export async function generateThumbnail(
  videoPath: string,
  outputDir: string
): Promise<string> {
  const thumbPath = path.join(outputDir, `thumb_${Date.now()}.jpg`);

  await new Promise<void>((resolve, reject) => {
    ffmpeg(videoPath)
      .seekInput(1)
      .outputOptions('-vframes', '1')
      .outputOptions('-q:v', '2')
      .output(thumbPath)
      .on('end', () => resolve())
      .on('error', (err: Error) => reject(err))
      .run();
  });

  return thumbPath;
}

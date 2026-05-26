import path from 'path';
import { v4 as uuid } from 'uuid';
import { ffmpeg } from './ffmpeg.js';

export interface FrameInfo {
  timestamp: number;
  path: string;
}

export async function extractSceneChangeFrames(
  videoPath: string,
  outputDir: string,
  threshold: number = 0.3
): Promise<FrameInfo[]> {
  return new Promise((resolve, reject) => {
    const frames: FrameInfo[] = [];

    ffmpeg(videoPath)
      .outputOptions('-vf', `select='gt(scene,${threshold})',showinfo`)
      .outputOptions('-vsync', 'vfr')
      .output(path.join(outputDir, 'scene_%04d.jpg'))
      .on('stderr', (line: string) => {
        // Parse pts_time from showinfo output
        const match = line.match(/pts_time:\s*([\d.]+)/);
        if (match) {
          const timestamp = parseFloat(match[1]);
          frames.push({ timestamp, path: '' });
        }
      })
      .on('end', () => {
        // Update paths after extraction
        const fs = require('fs');
        const files = fs.readdirSync(outputDir)
          .filter((f: string) => f.startsWith('scene_'))
          .sort();
        files.forEach((file: string, i: number) => {
          if (frames[i]) {
            frames[i].path = path.join(outputDir, file);
          }
        });
        resolve(frames);
      })
      .on('error', (err: Error) => reject(new Error(`Scene extraction failed: ${err.message}`)))
      .run();
  });
}

export async function extractKeyframes(
  videoPath: string,
  outputDir: string,
  intervalSeconds: number = 2
): Promise<FrameInfo[]> {
  return new Promise((resolve, reject) => {
    const frames: FrameInfo[] = [];
    let frameIndex = 0;

    ffmpeg(videoPath)
      .outputOptions('-vf', `fps=1/${intervalSeconds}`)
      .outputOptions('-q:v', '2')
      .output(path.join(outputDir, 'key_%04d.jpg'))
      .on('end', () => {
        const fs = require('fs');
        const files = fs.readdirSync(outputDir)
          .filter((f: string) => f.startsWith('key_'))
          .sort();
        files.forEach((file: string, i: number) => {
          frames.push({
            timestamp: i * intervalSeconds,
            path: path.join(outputDir, file),
          });
        });
        resolve(frames);
      })
      .on('error', (err: Error) => reject(new Error(`Keyframe extraction failed: ${err.message}`)))
      .run();
  });
}

export async function extractFramesAtTimestamps(
  videoPath: string,
  timestamps: number[],
  outputDir: string
): Promise<FrameInfo[]> {
  const frames: FrameInfo[] = [];

  for (let i = 0; i < timestamps.length; i++) {
    const ts = timestamps[i];
    const filename = `frame_${uuid().slice(0, 8)}_${i}.jpg`;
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

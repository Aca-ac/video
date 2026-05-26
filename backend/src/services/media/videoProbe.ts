import ffmpeg from 'fluent-ffmpeg';
import { config } from '../../config.js';
import type { VideoMetadata } from '@video-engine/shared';
import { v4 as uuid } from 'uuid';
import path from 'path';
import { path as ffmpegPath } from '@ffmpeg-installer/ffmpeg';
import { path as ffprobePath } from '@ffprobe-installer/ffprobe';
const ffmpegDir = path.dirname(ffmpegPath);
const ffprobeDir = path.dirname(ffprobePath);
process.env.PATH = `${ffmpegDir};${ffprobeDir};${process.env.PATH}`;
export interface ProbeResult {
  duration: number;
  fps: number;
  width: number;
  height: number;
  codec: string;
  hasAudio: boolean;
  audioCodec: string | null;
  sampleRate: number | null;
  fileSize: number;
}

export async function probeVideo(filePath: string): Promise<ProbeResult> {
  return new Promise((resolve, reject) => {
    ffmpeg.setFfprobePath(config.ffprobePath);

    ffmpeg.ffprobe(filePath, (err, metadata) => {
      if (err) {
        reject(new Error(`FFprobe failed: ${err.message}`));
        return;
      }

      const videoStream = metadata.streams.find(s => s.codec_type === 'video');
      const audioStream = metadata.streams.find(s => s.codec_type === 'audio');

      if (!videoStream) {
        reject(new Error('No video stream found'));
        return;
      }

      let fps = 30;
      if (videoStream.r_frame_rate) {
        const [num, den] = videoStream.r_frame_rate.split('/').map(Number);
        if (den) fps = Math.round(num / den);
      }

      resolve({
        duration: metadata.format.duration || 0,
        fps,
        width: videoStream.width || 0,
        height: videoStream.height || 0,
        codec: videoStream.codec_name || 'unknown',
        hasAudio: !!audioStream,
        audioCodec: audioStream?.codec_name || null,
        sampleRate: audioStream?.sample_rate || null,
        fileSize: metadata.format.size || 0,
      });
    });
  });
}

export async function createVideoMetadata(filePath: string, originalName: string): Promise<VideoMetadata> {
  const probe = await probeVideo(filePath);
  const thumbnailFilename = `${uuid()}_thumb.jpg`;
  const thumbnailPath = path.join(path.dirname(filePath), thumbnailFilename);
  await generateThumbnail(filePath, thumbnailPath);

  return {
    id: uuid(),
    filename: originalName,
    path: filePath,
    ...probe,
    thumbnailPath: thumbnailFilename,
  };
}

export async function generateThumbnail(videoPath: string, outputPath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    ffmpeg(videoPath)
      .screenshots({
        timestamps: ['1'],
        filename: path.basename(outputPath),
        folder: path.dirname(outputPath),
        size: '320x?',
      })
      .on('end', () => resolve(outputPath))
      .on('error', (err) => reject(new Error(`Thumbnail generation failed: ${err.message}`)));
  });
}

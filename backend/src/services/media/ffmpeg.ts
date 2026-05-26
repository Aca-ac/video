import ffmpeg from 'fluent-ffmpeg';
import { config } from '../../config.js';

ffmpeg.setFfmpegPath(config.ffmpegPath);
ffmpeg.setFfprobePath(config.ffprobePath);

export { ffmpeg };

export async function extractAudio(videoPath: string, outputPath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    ffmpeg(videoPath)
      .outputOptions('-vn')
      .outputOptions('-acodec', 'pcm_s16le')
      .outputOptions('-ar', '16000')
      .outputOptions('-ac', '1')
      .output(outputPath)
      .on('end', () => resolve(outputPath))
      .on('error', (err) => reject(new Error(`Audio extraction failed: ${err.message}`)))
      .run();
  });
}

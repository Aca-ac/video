import { ffmpeg } from './ffmpeg.js';

export interface SceneChange {
  timestamp: number;
  score: number;
}

export async function detectSceneChanges(
  videoPath: string,
  threshold: number = 0.3
): Promise<SceneChange[]> {
  return new Promise((resolve, reject) => {
    const scenes: SceneChange[] = [];

    ffmpeg(videoPath)
      .outputOptions('-vf', `select='gt(scene,${threshold})',showinfo`)
      .outputOptions('-vsync', 'vfr')
      .outputOptions('-f', 'null')
      .output(process.platform === 'win32' ? 'NUL' : '/dev/null')
      .on('stderr', (line: string) => {
        const timeMatch = line.match(/pts_time:\s*([\d.]+)/);
        const scoreMatch = line.match(/scene_score:\s*([\d.]+)/);
        if (timeMatch) {
          scenes.push({
            timestamp: parseFloat(timeMatch[1]),
            score: scoreMatch ? parseFloat(scoreMatch[1]) : 0,
          });
        }
      })
      .on('end', () => resolve(scenes))
      .on('error', (err: Error) => reject(new Error(`Scene detection failed: ${err.message}`)))
      .run();
  });
}

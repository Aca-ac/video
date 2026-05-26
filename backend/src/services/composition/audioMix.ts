import path from 'path';
import { ffmpeg } from '../media/ffmpeg.js';
import type { Track, Timeline } from '@video-engine/shared';

export async function mixAudioTracks(
  audioTracks: Track[],
  projectDir: string,
  outputDuration: number
): Promise<string | null> {
  const audioSegments = audioTracks.flatMap(t => t.segments);
  if (audioSegments.length === 0) return null;

  const outputPath = path.join(projectDir, 'output', `mixed_audio.wav`);

  // For simplicity, if there's only one audio source, just copy it
  // Full implementation would mix multiple sources with volume control
  const sources = [...new Set(audioSegments.map(s => s.sourceRef))].filter(Boolean);

  if (sources.length === 0) return null;

  if (sources.length === 1) {
    // Single source - just adjust volume
    const track = audioTracks[0];
    const volume = track?.volume ?? 1;

    await new Promise<void>((resolve, reject) => {
      ffmpeg(sources[0])
        .outputOptions('-af', `volume=${volume}`)
        .outputOptions('-t', outputDuration.toString())
        .output(outputPath)
        .on('end', () => resolve())
        .on('error', (err: Error) => reject(err))
        .run();
    });

    return outputPath;
  }

  // Multiple sources - use amix filter
  const inputArgs: string[] = [];
  const filterParts: string[] = [];

  for (let i = 0; i < sources.length; i++) {
    const track = audioTracks.find(t => t.segments.some(s => s.sourceRef === sources[i]));
    const volume = track?.volume ?? 1;
    filterParts.push(`[${i}:a]volume=${volume}[a${i}]`);
    inputArgs.push(sources[i]);
  }

  const mixInputs = sources.map((_, i) => `[a${i}]`).join('');
  filterParts.push(`${mixInputs}amix=inputs=${sources.length}:duration=longest:dropout_transition=2[out]`);

  await new Promise<void>((resolve, reject) => {
    let cmd = ffmpeg();
    for (const src of sources) {
      cmd = cmd.input(src);
    }
    cmd
      .complexFilter(filterParts.join(';'))
      .outputOptions('-map', '[out]')
      .outputOptions('-t', outputDuration.toString())
      .output(outputPath)
      .on('end', () => resolve())
      .on('error', (err: Error) => reject(err))
      .run();
  });

  return outputPath;
}

import fs from 'fs';
import { ffmpeg } from './ffmpeg.js';

export interface BeatInfo {
  bpm: number;
  beats: number[];
  downbeats: number[];
  energyProfile: { time: number; energy: number }[];
}

export async function detectBeats(audioPath: string): Promise<BeatInfo> {
  // Extract raw PCM data for analysis
  const pcmPath = audioPath.replace(/\.[^.]+$/, '_raw.pcm');

  await new Promise<void>((resolve, reject) => {
    ffmpeg(audioPath)
      .outputOptions('-f', 's16le')
      .outputOptions('-acodec', 'pcm_s16le')
      .outputOptions('-ar', '22050')
      .outputOptions('-ac', '1')
      .output(pcmPath)
      .on('end', () => resolve())
      .on('error', (err: Error) => reject(err))
      .run();
  });

  // Read PCM data
  const buffer = fs.readFileSync(pcmPath);
  const samples = new Int16Array(buffer.buffer, buffer.byteOffset, buffer.length / 2);
  const sampleRate = 22050;

  // Compute energy profile using windowed analysis
  const windowSize = Math.floor(sampleRate * 0.05); // 50ms windows
  const hopSize = Math.floor(windowSize / 2);
  const energyProfile: { time: number; energy: number }[] = [];

  for (let i = 0; i < samples.length - windowSize; i += hopSize) {
    let energy = 0;
    for (let j = 0; j < windowSize; j++) {
      const sample = samples[i + j] / 32768;
      energy += sample * sample;
    }
    energy /= windowSize;
    const time = i / sampleRate;
    energyProfile.push({ time, energy });
  }

  // Detect onset peaks (beats) using energy flux
  const beats: number[] = [];
  const fluxThreshold = computeFluxThreshold(energyProfile);

  for (let i = 1; i < energyProfile.length; i++) {
    const flux = energyProfile[i].energy - energyProfile[i - 1].energy;
    if (flux > fluxThreshold && isLocalPeak(energyProfile, i, 3)) {
      beats.push(energyProfile[i].time);
    }
  }

  // Estimate BPM from inter-beat intervals
  const bpm = estimateBPM(beats);

  // Detect downbeats (every 4th beat typically)
  const downbeats = beats.filter((_, i) => i % 4 === 0);

  // Cleanup
  try { fs.unlinkSync(pcmPath); } catch {}

  return {
    bpm: Math.round(bpm),
    beats,
    downbeats,
    energyProfile,
  };
}

function computeFluxThreshold(profile: { time: number; energy: number }[]): number {
  if (profile.length < 2) return 0;

  const fluxes: number[] = [];
  for (let i = 1; i < profile.length; i++) {
    fluxes.push(Math.max(0, profile[i].energy - profile[i - 1].energy));
  }

  const mean = fluxes.reduce((a, b) => a + b, 0) / fluxes.length;
  const variance = fluxes.reduce((a, b) => a + (b - mean) ** 2, 0) / fluxes.length;
  const std = Math.sqrt(variance);

  return mean + std * 1.5;
}

function isLocalPeak(
  profile: { time: number; energy: number }[],
  index: number,
  window: number
): boolean {
  const value = profile[index].energy;
  for (let i = Math.max(0, index - window); i <= Math.min(profile.length - 1, index + window); i++) {
    if (i !== index && profile[i].energy > value) return false;
  }
  return true;
}

function estimateBPM(beats: number[]): number {
  if (beats.length < 2) return 0;

  const intervals: number[] = [];
  for (let i = 1; i < Math.min(beats.length, 100); i++) {
    intervals.push(beats[i] - beats[i - 1]);
  }

  // Median interval
  intervals.sort((a, b) => a - b);
  const median = intervals[Math.floor(intervals.length / 2)];

  if (median <= 0) return 0;

  const bpm = 60 / median;
  // Normalize to typical range (60-180)
  while (bpm < 60) return bpm * 2;
  while (bpm > 180) return bpm / 2;
  return bpm;
}

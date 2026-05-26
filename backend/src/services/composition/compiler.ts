import type { Timeline, Track, TimelineSegment } from '@video-engine/shared';
import { buildTransition } from './transitions.js';

export interface CompilationResult {
  inputs: string[];
  filterComplex: string;
  outputMap: string[];
}

export function compileTimeline(
  timeline: Timeline,
  videoTrack: Track,
  materialPaths: Map<string, string>
): CompilationResult {
  const segments = videoTrack.segments.sort((a, b) => a.startTime - b.startTime);
  const inputs: string[] = [];
  const filters: string[] = [];
  const outputMap: string[] = [];

  if (segments.length === 0) {
    return { inputs: [], filterComplex: '', outputMap: [] };
  }

  // Collect unique input sources and build trim/scale filters
  const sourceMap = new Map<string, number>(); // sourceRef -> input index
  let inputIndex = 0;

  for (const seg of segments) {
    const sourcePath = materialPaths.get(seg.sourceRef) || seg.sourceRef;
    if (!sourceMap.has(sourcePath)) {
      sourceMap.set(sourcePath, inputIndex);
      inputs.push(sourcePath);
      inputIndex++;
    }
  }

  // If no material sources, use the original sample video as fallback
  if (inputs.length === 0) {
    return compileSimpleCopy(timeline, videoTrack);
  }

  // Build per-segment trim + scale filters
  const { width, height } = timeline.resolution;
  const { fps } = timeline;
  const segLabels: string[] = [];
  const audioLabels: string[] = [];

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const srcIdx = sourceMap.get(materialPaths.get(seg.sourceRef) || seg.sourceRef)!;
    const vLabel = `v${i}`;
    const aLabel = `a${i}`;

    const trimDuration = seg.endTime - seg.startTime;
    const srcStart = seg.sourceStartTime;

    filters.push(
      `[${srcIdx}:v]trim=${srcStart}:${srcStart + trimDuration},setpts=PTS-STARTPTS,scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=${fps}[${vLabel}]`
    );
    filters.push(
      `[${srcIdx}:a]atrim=${srcStart}:${srcStart + trimDuration},asetpts=PTS-STARTPTS[${aLabel}]`
    );

    segLabels.push(vLabel);
    audioLabels.push(aLabel);
  }

  // Apply transitions between segments
  if (segments.length > 1) {
    let currentVLabel = segLabels[0];
    let currentALabel = audioLabels[0];
    let accumulatedOffset = segments[0].endTime - segments[0].startTime;

    for (let i = 1; i < segments.length; i++) {
      const seg = segments[i];
      const transition = seg.transitionIn || segments[i - 1].transitionOut;

      const outV = i === segments.length - 1 ? 'vout' : `xv${i}`;
      const outA = i === segments.length - 1 ? 'aout' : `xa${i}`;

      if (transition && transition.type !== 'cut' && transition.duration > 0) {
        const transResult = buildTransition(transition, accumulatedOffset, seg.startTime);
        if (transResult.filterVideo) {
          filters.push(
            `[${currentVLabel}][${segLabels[i]}]${transResult.filterVideo}[${outV}]`
          );
          filters.push(
            `[${currentALabel}][${audioLabels[i]}]${transResult.filterAudio}[${outA}]`
          );
          accumulatedOffset += (seg.endTime - seg.startTime) - transition.duration;
        } else {
          // Cut - just concat
          filters.push(
            `[${currentVLabel}][${segLabels[i]}]concat=n=2:v=1:a=0[${outV}]`
          );
          filters.push(
            `[${currentALabel}][${audioLabels[i]}]concat=n=2:v=0:a=1[${outA}]`
          );
          accumulatedOffset += seg.endTime - seg.startTime;
        }
      } else {
        // No transition - concat
        filters.push(
          `[${currentVLabel}][${segLabels[i]}]concat=n=2:v=1:a=0[${outV}]`
        );
        filters.push(
          `[${currentALabel}][${audioLabels[i]}]concat=n=2:v=0:a=1[${outA}]`
        );
        accumulatedOffset += seg.endTime - seg.startTime;
      }

      currentVLabel = outV;
      currentALabel = outA;
    }

    outputMap.push('[vout]', '[aout]');
  } else {
    // Single segment
    outputMap.push(`[${segLabels[0]}]`, `[${audioLabels[0]}]`);
  }

  return {
    inputs,
    filterComplex: filters.join(';'),
    outputMap,
  };
}

export function compileSimpleCopy(
  timeline: Timeline,
  videoTrack: Track
): CompilationResult {
  // Simple case: just use concat filter with the original video
  const segments = videoTrack.segments.sort((a, b) => a.startTime - b.startTime);
  const filters: string[] = [];
  const audioLabels: string[] = [];

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const duration = seg.endTime - seg.startTime;

    filters.push(
      `[0:v]trim=${seg.startTime}:${seg.endTime},setpts=PTS-STARTPTS[v${i}]`
    );
    filters.push(
      `[0:a]atrim=${seg.startTime}:${seg.endTime},asetpts=PTS-STARTPTS[a${i}]`
    );
  }

  const vLabels = segments.map((_, i) => `[v${i}]`).join('');
  const aLabels = segments.map((_, i) => `[a${i}]`).join('');

  filters.push(`${vLabels}${aLabels}concat=n=${segments.length}:v=1:a=1[vout][aout]`);

  return {
    inputs: [], // Will be filled by the caller
    filterComplex: filters.join(';'),
    outputMap: ['[vout]', '[aout]'],
  };
}

import type { TransitionConfig, TransitionType } from '@video-engine/shared';

export interface FFmpegTransition {
  filterVideo: string;
  filterAudio: string;
  offsetAdjust: number;
}

export function buildTransition(
  config: TransitionConfig,
  prevEnd: number,
  nextStart: number
): FFmpegTransition {
  const d = config.duration;

  switch (config.type) {
    case 'fade':
    case 'dissolve':
      return {
        filterVideo: `xfade=transition=fade:duration=${d}:offset=${prevEnd - d}`,
        filterAudio: `acrossfade=d=${d}`,
        offsetAdjust: d,
      };

    case 'wipe-left':
      return {
        filterVideo: `xfade=transition=wipeleft:duration=${d}:offset=${prevEnd - d}`,
        filterAudio: `acrossfade=d=${d}`,
        offsetAdjust: d,
      };

    case 'wipe-right':
      return {
        filterVideo: `xfade=transition=wiperight:duration=${d}:offset=${prevEnd - d}`,
        filterAudio: `acrossfade=d=${d}`,
        offsetAdjust: d,
      };

    case 'slide':
      return {
        filterVideo: `xfade=transition=slideleft:duration=${d}:offset=${prevEnd - d}`,
        filterAudio: `acrossfade=d=${d}`,
        offsetAdjust: d,
      };

    case 'zoom-in':
      return {
        filterVideo: `xfade=transition=smoothup:duration=${d}:offset=${prevEnd - d}`,
        filterAudio: `acrossfade=d=${d}`,
        offsetAdjust: d,
      };

    case 'glitch':
      return {
        filterVideo: `xfade=transition=fadegrays:duration=${d}:offset=${prevEnd - d}`,
        filterAudio: `acrossfade=d=${d}`,
        offsetAdjust: d,
      };

    case 'cut':
    default:
      return {
        filterVideo: '',
        filterAudio: '',
        offsetAdjust: 0,
      };
  }
}

export function getAvailableTransitions(): TransitionType[] {
  return ['cut', 'fade', 'dissolve', 'wipe-left', 'wipe-right', 'zoom-in', 'slide', 'glitch'];
}

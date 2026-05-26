import type { Timeline, Track, TimelineSegment, SubtitleStyle } from '@video-engine/shared';

const DEFAULT_STYLE: SubtitleStyle = {
  fontFamily: 'sans-serif',
  fontSize: 0.05,
  color: '#FFFFFF',
  outlineColor: '#000000',
  position: 'bottom',
  hasAnimation: false,
  animationType: null,
  keywords: [],
  emphasisColor: null,
};

export function generateAssFile(
  timeline: Timeline,
  subtitleTrack: Track,
  style?: Partial<SubtitleStyle>
): string {
  const s = { ...DEFAULT_STYLE, ...style, ...timeline.tracks[0]?.segments[0]?.subtitleStyle };
  const { width, height } = timeline.resolution;

  // Convert hex colors to ASS format (&HAABBGGRR)
  const primaryColour = hexToAss(s.color);
  const outlineColour = hexToAss(s.outlineColor);

  const alignment = s.position === 'top' ? 8 : s.position === 'center' ? 5 : 2;
  const marginV = s.position === 'top' ? 40 : s.position === 'center' ? 0 : 40;

  const fontSize = Math.round(s.fontSize * height);

  const header = `[Script Info]
Title: Generated Subtitles
ScriptType: v4.00+
PlayResX: ${width}
PlayResY: ${height}
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,${s.fontFamily},${fontSize},${primaryColour},&H000000FF,${outlineColour},&H80000000,-1,0,0,0,100,100,0,0,1,2,1,${alignment},20,20,${marginV},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  const events = subtitleTrack.segments
    .filter(seg => seg.subtitleText)
    .map(seg => {
      const start = formatAssTime(seg.startTime);
      const end = formatAssTime(seg.endTime);
      let text = seg.subtitleText || '';

      // Apply keyword emphasis
      if (s.keywords?.length && s.emphasisColor) {
        for (const keyword of s.keywords) {
          const emphasisHex = hexToAss(s.emphasisColor);
          text = text.replace(
            new RegExp(keyword, 'g'),
            `{\\c${emphasisHex}}${keyword}{\\c${primaryColour}}`
          );
        }
      }

      // Apply animation
      if (s.hasAnimation && s.animationType === 'karaoke') {
        text = `{\\kf50}${text}`;
      } else if (s.hasAnimation && s.animationType === 'pop-in') {
        text = `{\\fscx0\\fscy0\\t(0,200,\\fscx100\\fscy100)}${text}`;
      }

      return `Dialogue: 0,${start},${end},Default,,0,0,0,,${text}`;
    })
    .join('\n');

  return header + events;
}

function formatAssTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const cs = Math.floor((seconds % 1) * 100);
  return `${h}:${pad(m)}:${pad(s)}.${pad(cs)}`;
}

function pad(n: number): string {
  return n.toString().padStart(2, '0');
}

function hexToAss(hex: string): string {
  // Convert #RRGGBB to &H00BBGGRR
  const r = hex.slice(1, 3);
  const g = hex.slice(3, 5);
  const b = hex.slice(5, 7);
  return `&H00${b}${g}${r}`.toUpperCase();
}

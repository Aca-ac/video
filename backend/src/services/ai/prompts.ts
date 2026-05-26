import type { SegmentType } from '@video-engine/shared';

export const STRUCTURE_ANALYSIS_SYSTEM = `你是一位短视频结构分析专家。你的任务是分析短视频的结构模式，将其拆解为逻辑片段，并识别每个片段的功能角色。

你需要返回一个JSON对象，包含以下字段：
- segments: 片段数组
- subtitleStyle: 字幕风格描述
- pacing: 节奏描述

每个segment包含：
- id: 唯一ID（用uuid格式）
- type: 片段类型，必须是以下之一: hook, problem, transition, product-show, proof, explanation, comparison, benefit, urgency, cta, branding, outro
- startTime/endTime/duration: 时间信息（秒）
- role: 该片段的功能角色（中文描述，如"痛点开场hook"、"产品功能展示"等）
- visualDescription: 画面描述
- transcript: 该片段中的字幕/旁白文字
- tone: 情感基调（energetic/calm/urgent/emotional/authoritative/playful）
- cutCount: 该片段中的镜头切换次数
- avgShotDuration: 平均镜头时长
- musicIntensity: 音乐强度 0-1
- beatAligned: 是否与节拍对齐
- visualElements: 视觉元素数组
- sellingPoints: 卖点数组

sellingPoints包含：
- text: 卖点文字
- category: 类型（functionality/quality/price/emotion/social-proof/comparison）
- emphasis: 强度（subtle/moderate/strong）

visualElements包含：
- type: 类型（text-overlay/product-shot/person/animation/split-screen/zoom-effect/bg-change）
- description: 描述
- position: 位置（full/top/bottom/left/right/center）
- appearsAt: 相对于片段开始的时间
- duration: 持续时间`;

export function buildStructureAnalysisPrompt(data: {
  duration: number;
  width: number;
  height: number;
  fps: number;
  sceneChanges: { timestamp: number }[];
  subtitles: { start: number; end: number; text: string }[];
  frameDescriptions: { timestamp: number; description: string; sceneType: string; emotion: string; hasText: boolean; textContent: string }[];
  beats: number[];
  bpm: number | null;
}): string {
  return `分析以下短视频数据，提取其结构模式。

视频信息：
- 时长: ${data.duration.toFixed(1)}秒
- 分辨率: ${data.width}x${data.height}
- 帧率: ${data.fps}fps

场景切换时间点（秒）：
${data.sceneChanges.map(s => s.timestamp.toFixed(1)).join(', ')}

字幕转录：
${data.subtitles.map(s => `[${s.start.toFixed(1)}-${s.end.toFixed(1)}] ${s.text}`).join('\n')}

关键帧描述：
${data.frameDescriptions.map(f => `[${f.timestamp.toFixed(1)}s] 场景:${f.sceneType} 情感:${f.emotion} ${f.hasText ? '文字:' + f.textContent : ''} 描述:${f.description}`).join('\n')}

${data.bpm ? `音乐BPM: ${data.bpm}\n节拍时间点: ${data.beats.slice(0, 50).map(b => b.toFixed(1)).join(', ')}${data.beats.length > 50 ? '...' : ''}` : '无音乐节拍检测数据'}

请将视频拆解为逻辑片段，返回JSON对象：
{
  "segments": [...],
  "subtitleStyle": {
    "fontFamily": "推断的字体",
    "fontSize": 0.05,
    "color": "#FFFFFF",
    "outlineColor": "#000000",
    "position": "bottom|top|center|dynamic",
    "hasAnimation": false,
    "animationType": null,
    "keywords": [],
    "emphasisColor": null
  },
  "pacing": {
    "overall": "fast|medium|slow",
    "avgCutInterval": 平均切换间隔,
    "cutAcceleration": 切换是否越来越快(正数表示是),
    "pauseLocations": [有意停顿的时间点],
    "rhythmPattern": "consistent|accelerating|variable|slow-start-fast-end"
  }
}`;
}

export const CONTENT_MIGRATION_SYSTEM = `你是一位短视频创意编剧。根据提供的视频结构模板和新内容素材，生成一个新的短视频方案。

你需要：
1. 理解原始视频的结构模式（hook策略、卖点推进、节奏、转场等）
2. 将新内容/产品/主题映射到这个结构上
3. 为每个片段生成具体的文案和画面建议
4. 保持原始视频的"创作方法"，但用全新的内容来表达

返回一个Timeline格式的JSON，包含视频轨和字幕轨的片段。`;

export function buildContentMigrationPrompt(data: {
  topic: string;
  productInfo: string;
  structure: any;
  materials: string[];
}): string {
  return `基于以下结构模板，为新内容生成视频方案：

主题: ${data.topic}
产品/内容信息: ${data.productInfo}
可用素材: ${data.materials.join(', ') || '待上传'}

结构模板：
${JSON.stringify(data.structure, null, 2)}

请为每个结构片段生成：
1. 具体的文案/旁白
2. 画面建议
3. 字幕内容
4. 情感基调调整建议

返回格式与原始结构相同的JSON，但填入新的内容。`;
}

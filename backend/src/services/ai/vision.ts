import fs from 'fs/promises';
import path from 'path';
import { config } from '../../config.js';
import type { FrameInfo } from '../media/frameExtract.js';

export interface FrameAnalysis {
  timestamp: number;
  description: string;
  visualElements: {
    type: string;
    description: string;
    position: string;
  }[];
  sceneType: string;
  emotion: string;
  hasText: boolean;
  textContent: string;
}

export async function analyzeFrames(frames: FrameInfo[]): Promise<FrameAnalysis[]> {
  if (!config.doubao.apiKey) {
    return frames.map(f => generateMockFrameAnalysis(f.timestamp));
  }

  const results: FrameAnalysis[] = [];
  const batchSize = 5;

  for (let i = 0; i < frames.length; i += batchSize) {
    const batch = frames.slice(i, i + batchSize);
    const batchResults = await analyzeFrameBatch(batch);
    results.push(...batchResults);
  }

  return results;
}

async function analyzeFrameBatch(frames: FrameInfo[]): Promise<FrameAnalysis[]> {
  const OpenAI = (await import('openai')).default;
  const client = new OpenAI({
    apiKey: config.doubao.apiKey,
    baseURL: config.doubao.baseUrl,
  });

  // Build multi-modal message with images
  const contentParts: any[] = [
    {
      type: 'text',
      text: `分析以下短视频关键帧画面。对每一帧，识别：
1. 画面内容描述（简短）
2. 视觉元素（文字、产品、人物、动画、特效等）
3. 场景类型（室内/室外/演播室/纯色背景等）
4. 情感氛围（活力/平静/紧迫/感性/权威/趣味）
5. 是否有文字覆盖层，如有则识别文字内容

返回JSON数组，每个元素对应一帧：
[{
  "timestamp": 时间戳秒数,
  "description": "画面描述",
  "visualElements": [{"type": "类型", "description": "描述", "position": "位置"}],
  "sceneType": "场景类型",
  "emotion": "情感",
  "hasText": true/false,
  "textContent": "识别到的文字"
}]`
    }
  ];

  for (const frame of frames) {
    try {
      const imageBuffer = await fs.readFile(frame.path);
      const base64 = imageBuffer.toString('base64');
      const ext = path.extname(frame.path).toLowerCase();
      const mimeType = ext === '.png' ? 'image/png' : 'image/jpeg';

      contentParts.push({
        type: 'image_url',
        image_url: {
          url: `data:${mimeType};base64,${base64}`,
        },
      });
    } catch {
      // Skip unreadable frames
    }
  }

  try {
    const response = await client.chat.completions.create({
      model: config.doubao.model,
      messages: [
        { role: 'user', content: contentParts as any },
      ],
      temperature: 0.2,
      max_tokens: 2048,
    });

    const text = response.choices[0]?.message?.content || '[]';
    const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/) || [null, text];
    return JSON.parse(jsonMatch[1].trim());
  } catch (err) {
    console.warn('Vision analysis failed:', err);
    return frames.map(f => generateMockFrameAnalysis(f.timestamp));
  }
}

function generateMockFrameAnalysis(timestamp: number): FrameAnalysis {
  const scenes = ['室内', '室外', '演播室', '纯色背景'];
  const emotions = ['活力', '平静', '紧迫', '感性'];

  return {
    timestamp,
    description: `视频在 ${timestamp.toFixed(1)}s 的画面`,
    visualElements: [
      { type: 'person', description: '人物', position: 'center' },
    ],
    sceneType: scenes[Math.floor(timestamp) % scenes.length],
    emotion: emotions[Math.floor(timestamp) % emotions.length],
    hasText: false,
    textContent: '',
  };
}

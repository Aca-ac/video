import { Router } from 'express';
import path from 'path';
import { v4 as uuid } from 'uuid';
import { FileManager } from '../services/storage/fileManager.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { chatJSON } from '../services/ai/llm.js';
import { CONTENT_MIGRATION_SYSTEM, buildContentMigrationPrompt } from '../services/ai/prompts.js';
import type { Project, Timeline, StructuralPattern } from '@video-engine/shared';

const router = Router();

// Generate new timeline from structure + new content
router.post('/:id/generate', asyncHandler(async (req, res) => {
  const projectDir = FileManager.getProjectDir(req.params.id);
  const project = await FileManager.readJson<Project>(path.join(projectDir, 'meta.json'));
  if (!project) throw new AppError(404, 'Project not found');

  const structure = await FileManager.readJson<StructuralPattern>(path.join(projectDir, 'structure.json'));
  if (!structure) throw new AppError(400, 'No structure found - run analysis first');

  const { topic, productInfo, materials = [] } = req.body;

  // Use LLM to generate content migration
  let migratedSegments: any[] = [];
  try {
    const prompt = buildContentMigrationPrompt({
      topic: topic || '',
      productInfo: productInfo || '',
      structure,
      materials,
    });

    const result = await chatJSON([
      { role: 'system', content: CONTENT_MIGRATION_SYSTEM },
      { role: 'user', content: prompt },
    ], { temperature: 0.7, maxTokens: 4096 });

    migratedSegments = (result as any).segments || [];
  } catch (err) {
    console.warn('LLM generation failed, using fallback:', err);
  }

  // Build timeline from structure, with LLM-generated content
  const timeline: Timeline = {
    id: uuid(),
    projectId: req.params.id,
    version: 1,
    name: `${topic || productInfo || '新方案'} - v1`,
    duration: structure.totalDuration,
    fps: structure.fps,
    resolution: structure.resolution,
    tracks: [
      {
        id: uuid(),
        type: 'video',
        name: '视频轨道',
        volume: 1,
        muted: false,
        segments: structure.segments.map((seg, i) => {
          const migrated = migratedSegments[i] || {};
          return {
            id: uuid(),
            trackId: '',
            startTime: seg.startTime,
            endTime: seg.endTime,
            sourceRef: '',
            sourceStartTime: 0,
            sourceEndTime: seg.duration,
            transitionIn: seg.type === 'hook' ? null : { type: 'fade' as const, duration: 0.3 },
            transitionOut: null,
            structureRole: seg.type,
          };
        }),
      },
      {
        id: uuid(),
        type: 'subtitle',
        name: '字幕轨道',
        volume: 1,
        muted: false,
        segments: structure.segments.map((seg, i) => {
          const migrated = migratedSegments[i] || {};
          return {
            id: uuid(),
            trackId: '',
            startTime: seg.startTime,
            endTime: seg.endTime,
            sourceRef: '',
            sourceStartTime: 0,
            sourceEndTime: seg.duration,
            transitionIn: null,
            transitionOut: null,
            subtitleText: migrated.transcript || seg.transcript || `[${seg.role}]`,
            structureRole: seg.type,
          };
        }),
      },
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  // Set track IDs
  for (const track of timeline.tracks) {
    for (const seg of track.segments) {
      seg.trackId = track.id;
    }
  }

  await FileManager.writeJson(path.join(projectDir, 'timeline.json'), timeline);
  project.currentTimelineId = timeline.id;
  project.status = 'editing';
  project.updatedAt = new Date().toISOString();
  await FileManager.writeJson(path.join(projectDir, 'meta.json'), project);

  res.json({ success: true, data: timeline });
}));

// AI edit - natural language instruction to modify timeline
router.post('/:id/ai-edit', asyncHandler(async (req, res) => {
  const { instruction } = req.body;
  const projectDir = FileManager.getProjectDir(req.params.id);
  const timeline = await FileManager.readJson<Timeline>(path.join(projectDir, 'timeline.json'));
  if (!timeline) throw new AppError(400, 'No timeline found - generate one first');

  try {
    const prompt = `你是一个短视频编辑助手。根据用户的编辑指令，修改以下时间线。

当前时间线：
${JSON.stringify(timeline, null, 2)}

用户指令：${instruction}

请返回修改后的时间线JSON（与输入格式相同），并在changes数组中说明做了哪些修改。
返回格式：{"tracks": [...], "changes": ["修改说明1", "修改说明2"]}`;

    const result = await chatJSON([
      { role: 'system', content: '你是一位短视频编辑专家，擅长根据自然语言指令修改视频时间线。返回纯JSON，不要其他内容。' },
      { role: 'user', content: prompt },
    ], { temperature: 0.3, maxTokens: 4096 }) as any;

    if (result.tracks) {
      const updatedTimeline: Timeline = {
        ...timeline,
        tracks: result.tracks,
        updatedAt: new Date().toISOString(),
      };
      await FileManager.writeJson(path.join(projectDir, 'timeline.json'), updatedTimeline);

      res.json({
        success: true,
        data: {
          timeline: updatedTimeline,
          changes: result.changes || ['已应用修改'],
        },
      });
    } else {
      res.json({
        success: true,
        data: {
          timeline,
          changes: result.changes || ['未能解析修改'],
        },
      });
    }
  } catch (err) {
    console.error('AI edit failed:', err);
    res.json({
      success: true,
      data: {
        timeline,
        changes: [`收到编辑指令: "${instruction}" - AI处理失败，请稍后重试`],
      },
    });
  }
}));

// Get timeline
router.get('/:id/timeline', asyncHandler(async (req, res) => {
  const projectDir = FileManager.getProjectDir(req.params.id);
  const timeline = await FileManager.readJson<Timeline>(path.join(projectDir, 'timeline.json'));
  if (!timeline) throw new AppError(404, 'Timeline not found');
  res.json({ success: true, data: timeline });
}));

// Update timeline
router.put('/:id/timeline', asyncHandler(async (req, res) => {
  const projectDir = FileManager.getProjectDir(req.params.id);
  const timeline: Timeline = req.body;
  timeline.updatedAt = new Date().toISOString();
  await FileManager.writeJson(path.join(projectDir, 'timeline.json'), timeline);
  res.json({ success: true, data: timeline });
}));

export default router;

import { Router } from 'express';
import path from 'path';
import { FileManager } from '../services/storage/fileManager.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { composeVideo, generateThumbnail } from '../services/composition/packager.js';
import type { Project, Timeline } from '@video-engine/shared';

const router = Router();

// Start composition
router.post('/:id/compose', asyncHandler(async (req, res) => {
  const projectDir = FileManager.getProjectDir(req.params.id);
  const project = await FileManager.readJson<Project>(path.join(projectDir, 'meta.json'));
  if (!project) throw new AppError(404, 'Project not found');

  const timeline = await FileManager.readJson<Timeline>(path.join(projectDir, 'timeline.json'));
  if (!timeline) throw new AppError(400, 'No timeline found');

  const jobId = FileManager.generateId();

  project.status = 'composing';
  project.updatedAt = new Date().toISOString();
  await FileManager.writeJson(path.join(projectDir, 'meta.json'), project);

  const outputSettings = req.body.outputSettings || {};

  // Run composition asynchronously
  composeVideo(timeline, project, projectDir, {
    width: outputSettings.width || timeline.resolution.width,
    height: outputSettings.height || timeline.resolution.height,
    fps: outputSettings.fps || timeline.fps,
    quality: outputSettings.quality || 'medium',
    format: outputSettings.format || 'mp4',
  })
    .then(async (outputPath) => {
      // Generate thumbnail
      try {
        await generateThumbnail(outputPath, path.join(projectDir, 'output'));
      } catch {}

      const projectMeta = await FileManager.readJson<Project>(path.join(projectDir, 'meta.json'));
      if (projectMeta) {
        projectMeta.status = 'completed';
        projectMeta.updatedAt = new Date().toISOString();
        await FileManager.writeJson(path.join(projectDir, 'meta.json'), projectMeta);
      }
    })
    .catch(async (err) => {
      console.error('Composition failed:', err);
      const projectMeta = await FileManager.readJson<Project>(path.join(projectDir, 'meta.json'));
      if (projectMeta) {
        projectMeta.status = 'error';
        projectMeta.updatedAt = new Date().toISOString();
        await FileManager.writeJson(path.join(projectDir, 'meta.json'), projectMeta);
      }
    });

  res.json({ success: true, data: { jobId } });
}));

// Get composed outputs
router.get('/:id/outputs', asyncHandler(async (req, res) => {
  const projectDir = FileManager.getProjectDir(req.params.id);
  const outputDir = path.join(projectDir, 'output');

  try {
    const fs = await import('fs/promises');
    const files = await fs.readdir(outputDir);
    const outputs = files
      .filter(f => f.endsWith('.mp4') || f.endsWith('.mov'))
      .map(f => ({
        filename: f,
        url: `/data/projects/${req.params.id}/output/${f}`,
      }));
    res.json({ success: true, data: outputs });
  } catch {
    res.json({ success: true, data: [] });
  }
}));

export default router;

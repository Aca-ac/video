import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import path from 'path';
import { FileManager } from '../services/storage/fileManager.js';
import { createVideoMetadata } from '../services/media/videoProbe.js';
import { uploadVideo } from '../middleware/upload.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import type { Project } from '@video-engine/shared';

const router = Router();

// List all projects
router.get('/', asyncHandler(async (_req, res) => {
  const projectsDir = (await import('../config.js')).config.projectsDir;
  const entries = await (await import('fs/promises')).readdir(projectsDir, { withFileTypes: true }).catch(() => []);
  const projects: Project[] = [];

  for (const entry of entries) {
    if (entry.isDirectory()) {
      const meta = await FileManager.readJson<Project>(path.join(projectsDir, entry.name, 'meta.json'));
      if (meta) projects.push(meta);
    }
  }

  res.json({ success: true, data: projects.sort((a, b) => b.createdAt.localeCompare(a.createdAt)) });
}));

// Create project
router.post('/', asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  const id = FileManager.generateId();
  const now = new Date().toISOString();

  await FileManager.initProjectDir(id);

  const project: Project = {
    id,
    name: name || '未命名项目',
    description: description || '',
    status: 'created',
    sampleVideo: null,
    materials: [],
    structureId: null,
    currentTimelineId: null,
    createdAt: now,
    updatedAt: now,
  };

  await FileManager.writeJson(path.join(FileManager.getProjectDir(id), 'meta.json'), project);
  res.json({ success: true, data: project });
}));

// Get project
router.get('/:id', asyncHandler(async (req, res) => {
  const project = await FileManager.readJson<Project>(path.join(FileManager.getProjectDir(req.params.id), 'meta.json'));
  if (!project) throw new AppError(404, 'Project not found');
  res.json({ success: true, data: project });
}));

// Delete project
router.delete('/:id', asyncHandler(async (req, res) => {
  await FileManager.deleteDir(FileManager.getProjectDir(req.params.id));
  res.json({ success: true });
}));

// Upload sample video
router.post('/:id/upload', uploadVideo.single('video'), asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError(400, 'No video file provided');

  const projectDir = FileManager.getProjectDir(req.params.id);
  const project = await FileManager.readJson<Project>(path.join(projectDir, 'meta.json'));
  if (!project) throw new AppError(404, 'Project not found');

  const destPath = path.join(projectDir, req.file.filename);
  await FileManager.moveFile(req.file.path, destPath);

  const metadata = await createVideoMetadata(destPath, req.file.originalname);
  project.sampleVideo = metadata;
  project.status = 'uploaded';
  project.updatedAt = new Date().toISOString();

  await FileManager.writeJson(path.join(projectDir, 'meta.json'), project);
  res.json({ success: true, data: project });
}));

export default router;

import { Router } from 'express';
import path from 'path';
import { FileManager } from '../services/storage/fileManager.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { runFullAnalysis } from '../workers/analysisWorker.js';
import type { Project, StructuralPattern, AnalysisProgress } from '@video-engine/shared';

const router = Router();

// Store active analysis progress for SSE
const activeAnalyses = new Map<string, AnalysisProgress>();

// Start analysis
router.post('/:id/analyze', asyncHandler(async (req, res) => {
  const projectDir = FileManager.getProjectDir(req.params.id);
  const project = await FileManager.readJson<Project>(path.join(projectDir, 'meta.json'));
  if (!project) throw new AppError(404, 'Project not found');
  if (!project.sampleVideo) throw new AppError(400, 'No sample video uploaded');

  const jobId = FileManager.generateId();

  // Update project status
  project.status = 'analyzing';
  project.updatedAt = new Date().toISOString();
  await FileManager.writeJson(path.join(projectDir, 'meta.json'), project);

  // Run full analysis asynchronously
  runFullAnalysis(projectDir, project, (progress) => {
    activeAnalyses.set(jobId, progress);
  })
    .then(async (structure) => {
      // Save structure
      await FileManager.writeJson(path.join(projectDir, 'structure.json'), structure);

      // Update project
      const projectMeta = await FileManager.readJson<Project>(path.join(projectDir, 'meta.json'));
      if (projectMeta) {
        projectMeta.status = 'analyzed';
        projectMeta.structureId = structure.id;
        projectMeta.updatedAt = new Date().toISOString();
        await FileManager.writeJson(path.join(projectDir, 'meta.json'), projectMeta);
      }

      // Mark completed in progress tracker
      const p = activeAnalyses.get(jobId);
      if (p) {
        p.status = 'completed';
        activeAnalyses.set(jobId, p);
      }
    })
    .catch(async (err) => {
      console.error('Analysis failed:', err);

      const projectMeta = await FileManager.readJson<Project>(path.join(projectDir, 'meta.json'));
      if (projectMeta) {
        projectMeta.status = 'error';
        projectMeta.updatedAt = new Date().toISOString();
        await FileManager.writeJson(path.join(projectDir, 'meta.json'), projectMeta);
      }

      const p = activeAnalyses.get(jobId);
      if (p) {
        p.status = 'error';
        p.error = err instanceof Error ? err.message : 'Unknown error';
        activeAnalyses.set(jobId, p);
      }
    });

  res.json({ success: true, data: { jobId } });
}));

// SSE stream for analysis progress
router.get('/:id/analysis/stream', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
  });

  const jobId = req.query.jobId as string;
  if (!jobId) {
    res.write(`data: ${JSON.stringify({ error: 'No jobId provided' })}\n\n`);
    res.end();
    return;
  }

  const interval = setInterval(() => {
    const progress = activeAnalyses.get(jobId);
    if (progress) {
      res.write(`data: ${JSON.stringify(progress)}\n\n`);
      if (progress.status === 'completed' || progress.status === 'error') {
        clearInterval(interval);
        res.end();
        activeAnalyses.delete(jobId);
      }
    }
  }, 1000);

  req.on('close', () => {
    clearInterval(interval);
  });
});

// Get analysis status
router.get('/:id/analysis', asyncHandler(async (req, res) => {
  const projectDir = FileManager.getProjectDir(req.params.id);
  const structure = await FileManager.readJson<StructuralPattern>(path.join(projectDir, 'structure.json'));

  if (structure) {
    res.json({ success: true, data: { status: 'completed', structure } });
  } else {
    const project = await FileManager.readJson<Project>(path.join(projectDir, 'meta.json'));
    res.json({ success: true, data: { status: project?.status || 'pending' } });
  }
}));

// Get structure
router.get('/:id/structure', asyncHandler(async (req, res) => {
  const projectDir = FileManager.getProjectDir(req.params.id);
  const structure = await FileManager.readJson<StructuralPattern>(path.join(projectDir, 'structure.json'));
  if (!structure) throw new AppError(404, 'Structure not found - run analysis first');
  res.json({ success: true, data: structure });
}));

// Update structure
router.put('/:id/structure', asyncHandler(async (req, res) => {
  const projectDir = FileManager.getProjectDir(req.params.id);
  const project = await FileManager.readJson<Project>(path.join(projectDir, 'meta.json'));
  if (!project) throw new AppError(404, 'Project not found');

  const structure: StructuralPattern = req.body;
  await FileManager.writeJson(path.join(projectDir, 'structure.json'), structure);

  project.status = 'analyzed';
  project.updatedAt = new Date().toISOString();
  await FileManager.writeJson(path.join(projectDir, 'meta.json'), project);

  res.json({ success: true, data: structure });
}));

export default router;

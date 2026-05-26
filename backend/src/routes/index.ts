import { Router } from 'express';
import projectRoutes from './project.js';
import analysisRoutes from './analysis.js';
import compositionRoutes from './composition.js';
import aiRoutes from './ai.js';

const router = Router();

// Health check
router.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

router.use('/projects', projectRoutes);
router.use('/projects', analysisRoutes);
router.use('/projects', compositionRoutes);
router.use('/projects', aiRoutes);

export default router;

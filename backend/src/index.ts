import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { errorHandler } from './middleware/errorHandler.js';
import { FileManager } from './services/storage/fileManager.js';
import routes from './routes/index.js';

// Prevent unhandled errors from crashing the process
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection:', reason);
});
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
});

async function main() {
  // Initialize directories
  await FileManager.init();

  const app = express();

  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Serve static files from data directory (for thumbnails, outputs)
  app.use('/data', express.static(config.dataDir));

  // API routes
  app.use('/api', routes);

  // Error handler
  app.use(errorHandler);

  app.listen(config.port, () => {
    console.log(`Backend server running on http://localhost:${config.port}`);
    console.log(`API: http://localhost:${config.port}/api/health`);
  });
}

main().catch(console.error);

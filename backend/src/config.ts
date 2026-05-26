import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');

const require = createRequire(import.meta.url);

// Use npm-installed ffmpeg/ffprobe binaries
let ffmpegPath = 'ffmpeg';
let ffprobePath = 'ffprobe';
try {
  const ffmpegInstaller = require('@ffmpeg-installer/ffmpeg');
  ffmpegPath = ffmpegInstaller.path;
} catch {}
try {
  const ffprobeInstaller = require('@ffprobe-installer/ffprobe');
  ffprobePath = ffprobeInstaller.path;
} catch {}

export const config = {
  port: parseInt(process.env.PORT || '3001'),
  rootDir: ROOT_DIR,
  dataDir: path.join(ROOT_DIR, 'data'),
  uploadsDir: path.join(ROOT_DIR, 'data', 'uploads'),
  projectsDir: path.join(ROOT_DIR, 'data', 'projects'),
  tempDir: path.join(ROOT_DIR, 'data', 'temp'),

  // 火山引擎 / Doubao API
  doubao: {
    apiKey: process.env.DOUBAO_API_KEY || '',
    baseUrl: process.env.DOUBAO_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v3',
    model: process.env.DOUBAO_MODEL || 'doubao-seed-2.0-lite',
  },

  // FFmpeg (auto-detected from npm packages)
  ffmpegPath: process.env.FFMPEG_PATH || ffmpegPath,
  ffprobePath: process.env.FFPROBE_PATH || ffprobePath,

  // CORS
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
};

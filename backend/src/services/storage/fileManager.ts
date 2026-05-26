import fs from 'fs/promises';
import path from 'path';
import { v4 as uuid } from 'uuid';
import { config } from '../../config.js';

export class FileManager {
  static async init() {
    const dirs = [config.dataDir, config.uploadsDir, config.projectsDir, config.tempDir];
    for (const dir of dirs) {
      await fs.mkdir(dir, { recursive: true });
    }
  }

  static getProjectDir(projectId: string): string {
    return path.join(config.projectsDir, projectId);
  }

  static async initProjectDir(projectId: string) {
    const base = this.getProjectDir(projectId);
    const dirs = [
      base,
      path.join(base, 'materials'),
      path.join(base, 'frames'),
      path.join(base, 'audio'),
      path.join(base, 'subtitles'),
      path.join(base, 'output'),
    ];
    for (const dir of dirs) {
      await fs.mkdir(dir, { recursive: true });
    }
    return base;
  }

  static async readJson<T>(filePath: string): Promise<T | null> {
    try {
      const data = await fs.readFile(filePath, 'utf-8');
      return JSON.parse(data);
    } catch {
      return null;
    }
  }

  static async writeJson(filePath: string, data: unknown) {
    await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');
  }

  static async fileExists(filePath: string): Promise<boolean> {
    try {
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  static async moveFile(src: string, dest: string) {
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.rename(src, dest);
  }

  static async deleteDir(dirPath: string) {
    try {
      await fs.rm(dirPath, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }

  static generateId(): string {
    return uuid();
  }
}

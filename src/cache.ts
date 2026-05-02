import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import * as crypto from 'crypto';

export interface CachedResponse {
  model: string;
  provider: string;
  response: string;
  tokens: number;
  timestamp: number;
}

export class CacheManager {
  private storageUri: vscode.Uri;
  private cacheDir: string;
  private maxCacheSize = 100;
  private cacheExpiryDays = 30;

  constructor(storageUri: vscode.Uri) {
    this.storageUri = storageUri;
    this.cacheDir = path.join(storageUri.fsPath, 'cache');

    if (!fs.existsSync(this.cacheDir)) {
      fs.mkdirSync(this.cacheDir, { recursive: true });
    }

    this.cleanOldCache();
  }

  private hashPrompt(prompt: string): string {
    return crypto.createHash('md5').update(prompt).digest('hex');
  }

  get(prompt: string): CachedResponse | null {
    const hash = this.hashPrompt(prompt);
    const cacheFile = path.join(this.cacheDir, `${hash}.json`);

    if (!fs.existsSync(cacheFile)) {
      return null;
    }

    try {
      const data = fs.readFileSync(cacheFile, 'utf-8');
      const cached = JSON.parse(data) as CachedResponse;

      const ageInDays = (Date.now() - cached.timestamp) / (1000 * 60 * 60 * 24);
      if (ageInDays > this.cacheExpiryDays) {
        fs.unlinkSync(cacheFile);
        return null;
      }

      return cached;
    } catch (error) {
      return null;
    }
  }

  set(prompt: string, response: CachedResponse): void {
    const hash = this.hashPrompt(prompt);
    const cacheFile = path.join(this.cacheDir, `${hash}.json`);

    try {
      fs.writeFileSync(cacheFile, JSON.stringify(response, null, 2));
    } catch (error) {
      console.error('Failed to write cache:', error);
    }
  }

  private cleanOldCache(): void {
    try {
      if (!fs.existsSync(this.cacheDir)) return;
      const files = fs.readdirSync(this.cacheDir);

      for (const file of files) {
        const filePath = path.join(this.cacheDir, file);
        const stats = fs.statSync(filePath);
        const ageInDays = (Date.now() - stats.mtimeMs) / (1000 * 60 * 60 * 24);

        if (ageInDays > this.cacheExpiryDays) {
          fs.unlinkSync(filePath);
        }
      }

      let fileStats = fs.readdirSync(this.cacheDir).map(file => ({
        name: file,
        time: fs.statSync(path.join(this.cacheDir, file)).mtimeMs
      })).sort((a, b) => a.time - b.time);

      while (fileStats.length > this.maxCacheSize) {
        const oldest = fileStats.shift();
        if (oldest) {
          fs.unlinkSync(path.join(this.cacheDir, oldest.name));
        }
      }
    } catch (error) {
      console.error('Failed to clean cache:', error);
    }
  }

  clear(): void {
    try {
      if (!fs.existsSync(this.cacheDir)) return;
      const files = fs.readdirSync(this.cacheDir);
      for (const file of files) {
        fs.unlinkSync(path.join(this.cacheDir, file));
      }
    } catch (error) {
      console.error('Failed to clear cache:', error);
    }
  }
}

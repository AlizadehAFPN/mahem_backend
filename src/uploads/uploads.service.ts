import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { basename, extname, join } from 'node:path';
import { AppConfig } from '../config/configuration';

const UPLOADS_DIR = join(process.cwd(), 'uploads');

@Injectable()
export class UploadsService {
  private readonly logger = new Logger(UploadsService.name);
  private readonly appConfig: AppConfig;

  constructor(configService: ConfigService) {
    this.appConfig = configService.getOrThrow<AppConfig>('app');
  }

  async uploadFile(file: Express.Multer.File): Promise<{ url: string }> {
    await mkdir(UPLOADS_DIR, { recursive: true });
    const filename = `${randomUUID()}${extname(file.originalname)}`;
    await writeFile(join(UPLOADS_DIR, filename), file.buffer);

    return { url: `${this.appConfig.publicUrl}/uploads/${filename}` };
  }

  // Whether a client-supplied image value is one of our own uploads, i.e. it
  // was produced by uploadFile() above. Callers that accept an image URL from
  // the client rather than the file itself (chat messages, which upload over
  // REST and then send the URL over the socket) use this so a user cannot turn
  // a message into a hotlink to an arbitrary third-party host.
  isManagedUploadUrl(url: string): boolean {
    const prefix = `${this.appConfig.publicUrl}/uploads/`;
    if (!url.startsWith(prefix)) return false;
    // Nothing but a plain filename may follow the prefix — no traversal, no
    // nested path, no query string.
    const name = url.slice(prefix.length);
    return name.length > 0 && /^[A-Za-z0-9._-]+$/.test(name) && name !== '..';
  }

  // Maps a stored image value (a full `.../uploads/<file>` URL, or a bare
  // filename) to the file on disk, guarding against path traversal by only
  // ever using the basename. Returns null for values that don't point at an
  // upload we manage (e.g. an external URL with no /uploads/ segment).
  private resolveUploadPath(stored: string): string | null {
    if (!stored) return null;
    const marker = '/uploads/';
    const idx = stored.lastIndexOf(marker);
    const raw = idx >= 0 ? stored.slice(idx + marker.length) : stored;
    // Drop any query string and reduce to a plain filename.
    const name = basename(raw.split('?')[0].split('#')[0]);
    if (!name || name === '.' || name === '..') return null;
    return join(UPLOADS_DIR, name);
  }

  // Best-effort deletion of uploaded files by their stored URL/path. Missing
  // files are ignored so this never blocks the caller (e.g. user deletion).
  // Returns how many files were actually removed.
  async removeByUrls(
    urls: Array<string | null | undefined>,
  ): Promise<number> {
    let removed = 0;
    await Promise.all(
      urls.map(async (url) => {
        if (!url) return;
        const path = this.resolveUploadPath(url);
        if (!path) return;
        try {
          await unlink(path);
          removed += 1;
        } catch (err) {
          const code = (err as NodeJS.ErrnoException).code;
          // ENOENT (already gone) is expected and fine; log anything else.
          if (code !== 'ENOENT') {
            this.logger.warn(
              `Failed to delete upload ${path}: ${(err as Error).message}`,
            );
          }
        }
      }),
    );
    return removed;
  }
}

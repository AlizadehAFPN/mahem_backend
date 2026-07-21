import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { extname, join } from 'node:path';
import { AppConfig } from '../config/configuration';

const UPLOADS_DIR = join(process.cwd(), 'uploads');

@Injectable()
export class UploadsService {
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
}

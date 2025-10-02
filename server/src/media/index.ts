import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createReadStream, createWriteStream, existsSync, mkdirSync } from 'fs';
import { join, dirname, extname, basename } from 'path';
import { pipeline } from 'stream/promises';
import { createHash } from 'crypto';
import ffmpeg from 'fluent-ffmpeg';
import { promisify } from 'util';
import { exec } from 'child_process';
import { s3Config, signedUrlConfig } from '../config/s3.js';

const execAsync = promisify(exec);

// Конфигурация S3
const s3Client = new S3Client({
  region: s3Config.region,
  credentials: s3Config.credentials,
});

const BUCKET_NAME = s3Config.bucketName;
const MEDIA_BASE_URL = s3Config.baseUrl;

// Локальная папка для временных файлов
const TEMP_DIR = join(process.cwd(), 'temp');
const MEDIA_DIR = join(process.cwd(), 'media');

// Создаем папки если их нет
[TEMP_DIR, MEDIA_DIR].forEach(dir => {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
});

export interface MediaUploadOptions {
  filename: string;
  buffer: Buffer;
  contentType: string;
  folder?: string;
}

export interface MediaProcessOptions {
  inputPath: string;
  outputPath: string;
  quality?: 'low' | 'medium' | 'high';
  format?: 'mp4' | 'webm' | 'hls';
  duration?: number;
  startTime?: number;
}

export interface HLSConfig {
  segmentDuration: number;
  playlistSize: number;
  bitrate: string;
  resolution?: string;
}

export class MediaService {
  private s3Client: S3Client;
  private bucketName: string;

  constructor() {
    this.s3Client = s3Client;
    this.bucketName = BUCKET_NAME;
  }

  /**
   * Загрузка файла в S3
   */
  async uploadToS3(options: MediaUploadOptions): Promise<string> {
    const { filename, buffer, contentType, folder = '' } = options;
    const key = folder ? `${folder}/${filename}` : filename;

    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: key,
      Body: buffer,
      ContentType: contentType,
      ACL: 'public-read',
    });

    await this.s3Client.send(command);
    return `${MEDIA_BASE_URL}/${key}`;
  }

  /**
   * Получение подписанного URL для приватного доступа
   */
  async getSignedUrl(key: string, expiresIn: number = signedUrlConfig.defaultExpiration): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: key,
    });

    return await getSignedUrl(this.s3Client, command, { expiresIn });
  }

  /**
   * Генерация подписанного URL для media:play с коротким TTL
   */
  async getMediaPlaySignedUrl(key: string): Promise<string> {
    return this.getSignedUrl(key, signedUrlConfig.mediaPlayExpiration);
  }

  /**
   * Генерация подписанного URL для media:stop (немедленное истечение)
   */
  async getMediaStopSignedUrl(key: string): Promise<string> {
    return this.getSignedUrl(key, signedUrlConfig.mediaStopExpiration);
  }

  /**
   * Проверка, является ли URL подписанным
   */
  isSignedUrl(url: string): boolean {
    return url.includes('X-Amz-Algorithm') && url.includes('X-Amz-Signature');
  }

  /**
   * Извлечение ключа S3 из URL (обычного или подписанного)
   */
  extractS3Key(url: string): string {
    // Убираем базовый URL
    let key = url.replace(MEDIA_BASE_URL + '/', '');
    
    // Если это подписанный URL, извлекаем ключ из параметра
    if (this.isSignedUrl(url)) {
      const urlObj = new URL(url);
      key = urlObj.pathname.substring(1); // убираем первый слеш
    }
    
    return key;
  }

  /**
   * Удаление файла из S3
   */
  async deleteFromS3(key: string): Promise<void> {
    const command = new DeleteObjectCommand({
      Bucket: this.bucketName,
      Key: key,
    });

    await this.s3Client.send(command);
  }

  /**
   * Скачивание файла из S3 во временную папку
   */
  async downloadFromS3(key: string): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: key,
    });

    const response = await this.s3Client.send(command);
    const tempPath = join(TEMP_DIR, basename(key));
    
    if (response.Body) {
      const stream = response.Body as NodeJS.ReadableStream;
      await pipeline(stream, createWriteStream(tempPath));
    }

    return tempPath;
  }

  /**
   * Обработка видео с помощью FFmpeg
   */
  async processVideo(options: MediaProcessOptions): Promise<string> {
    const { inputPath, outputPath, quality = 'medium', format = 'mp4', duration, startTime = 0 } = options;

    const qualitySettings = {
      low: { bitrate: '500k', resolution: '640x360' },
      medium: { bitrate: '1500k', resolution: '1280x720' },
      high: { bitrate: '3000k', resolution: '1920x1080' },
    };

    const settings = qualitySettings[quality];

    return new Promise((resolve, reject) => {
      let command = ffmpeg(inputPath)
        .inputOptions([`-ss ${startTime}`])
        .videoCodec('libx264')
        .audioCodec('aac')
        .size(settings.resolution)
        .videoBitrate(settings.bitrate)
        .audioBitrate('128k')
        .fps(30);

      if (duration) {
        command = command.duration(duration);
      }

      if (format === 'hls') {
        command = command
          .format('hls')
          .outputOptions([
            '-hls_time 10',
            '-hls_list_size 0',
            '-hls_segment_filename',
            outputPath.replace('.m3u8', '_%03d.ts'),
          ]);
      } else {
        command = command.format(format);
      }

      command
        .output(outputPath)
        .on('end', () => resolve(outputPath))
        .on('error', reject)
        .run();
    });
  }

  /**
   * Создание HLS плейлиста из видео
   */
  async createHLS(inputPath: string, outputDir: string, config: HLSConfig = {
    segmentDuration: 2, // 2-second segments as requested
    playlistSize: 0,
    bitrate: '1500k',
    resolution: '1280x720'
  }): Promise<string> {
    const { segmentDuration, playlistSize, bitrate, resolution } = config;
    const playlistPath = join(outputDir, 'playlist.m3u8');

    return new Promise((resolve, reject) => {
      let command = ffmpeg(inputPath)
        .audioCodec('aac')
        .audioBitrate('128k')
        .format('hls');
      
      // Only add video settings if resolution is provided (for video files)
      if (resolution) {
        command = command
          .videoCodec('libx264')
          .size(resolution)
          .videoBitrate(bitrate)
          .fps(30);
      }
      
      command
        .outputOptions([
          `-hls_time ${segmentDuration}`,
          `-hls_list_size ${playlistSize}`,
          '-hls_segment_filename',
          join(outputDir, 'segment_%03d.ts'),
          '-hls_flags delete_segments',
        ])
        .output(playlistPath)
        .on('end', () => resolve(playlistPath))
        .on('error', reject)
        .run();
    });
  }

  /**
   * Извлечение аудио из видео
   */
  async extractAudio(inputPath: string, outputPath: string): Promise<string> {
    return new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .noVideo()
        .audioCodec('mp3')
        .audioBitrate('128k')
        .output(outputPath)
        .on('end', () => resolve(outputPath))
        .on('error', reject)
        .run();
    });
  }

  /**
   * Создание превью изображения из видео
   */
  async createThumbnail(inputPath: string, outputPath: string, timeOffset: number = 5): Promise<string> {
    return new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .screenshots({
          timestamps: [timeOffset],
          filename: basename(outputPath),
          folder: dirname(outputPath),
          size: '320x240'
        })
        .on('end', () => resolve(outputPath))
        .on('error', reject);
    });
  }

  /**
   * Получение метаданных медиафайла
   */
  async getMediaMetadata(inputPath: string): Promise<any> {
    return new Promise((resolve, reject) => {
      ffmpeg.ffprobe(inputPath, (err: any, metadata: any) => {
        if (err) reject(err);
        else resolve(metadata);
      });
    });
  }

  /**
   * Генерация хеша файла для кеширования
   */
  generateFileHash(buffer: Buffer): string {
    return createHash('md5').update(buffer).digest('hex');
  }

  /**
   * Очистка временных файлов
   */
  async cleanupTempFiles(pattern: string = '*'): Promise<void> {
    try {
      await execAsync(`rm -rf ${join(TEMP_DIR, pattern)}`);
    } catch (error) {
      console.warn('Failed to cleanup temp files:', error);
    }
  }
}

export const mediaService = new MediaService();

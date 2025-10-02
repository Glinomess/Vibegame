import { createHash } from 'crypto';
import { extname, basename, join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { mimeTypes } from '../config/s3.js';
import { StreamUtils } from './stream-utils.js';

/**
 * Генерация уникального имени файла
 */
export function generateUniqueFilename(originalName: string, prefix?: string): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 8);
  const extension = extname(originalName);
  const name = basename(originalName, extension);
  
  const uniqueName = prefix 
    ? `${prefix}_${timestamp}_${random}_${name}${extension}`
    : `${timestamp}_${random}_${name}${extension}`;
    
  return uniqueName;
}

/**
 * Получение MIME типа по расширению файла
 */
export function getMimeType(filename: string): string {
  const ext = extname(filename).toLowerCase().substring(1);
  
  // Проверяем видео
  if (ext in mimeTypes.video) {
    return mimeTypes.video[ext as keyof typeof mimeTypes.video];
  }
  
  // Проверяем аудио
  if (ext in mimeTypes.audio) {
    return mimeTypes.audio[ext as keyof typeof mimeTypes.audio];
  }
  
  // Проверяем изображения
  if (ext in mimeTypes.image) {
    return mimeTypes.image[ext as keyof typeof mimeTypes.image];
  }
  
  return 'application/octet-stream';
}

/**
 * Проверка поддерживаемого типа файла
 */
export function isSupportedMediaType(filename: string): boolean {
  const ext = extname(filename).toLowerCase().substring(1);
  const allTypes = { ...mimeTypes.video, ...mimeTypes.audio, ...mimeTypes.image };
  return ext in allTypes;
}

/**
 * Генерация хеша файла
 */
export function generateFileHash(buffer: Buffer): string {
  return createHash('md5').update(buffer).digest('hex');
}

/**
 * Создание папки если её нет
 */
export function ensureDirectoryExists(dirPath: string): void {
  if (!existsSync(dirPath)) {
    mkdirSync(dirPath, { recursive: true });
  }
}

/**
 * Сохранение файла на диск используя стрим
 */
export async function saveFileToDisk(filePath: string, buffer: Buffer): Promise<void> {
  ensureDirectoryExists(join(filePath, '..'));
  await StreamUtils.writeFileStream(filePath, buffer);
}

/**
 * Чтение файла с диска используя стрим
 */
export async function readFileFromDisk(filePath: string): Promise<Buffer> {
  return await StreamUtils.readFileStream(filePath);
}

/**
 * Получение размера файла в человекочитаемом формате
 */
export function formatFileSize(bytes: number): string {
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  if (bytes === 0) return '0 Bytes';
  
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
}

/**
 * Валидация размера файла
 */
export function validateFileSize(size: number, maxSize: number = 100 * 1024 * 1024): boolean {
  return size <= maxSize;
}

/**
 * Получение расширения файла
 */
export function getFileExtension(filename: string): string {
  return extname(filename).toLowerCase().substring(1);
}

/**
 * Проверка является ли файл видео
 */
export function isVideoFile(filename: string): boolean {
  const ext = getFileExtension(filename);
  return ext in mimeTypes.video;
}

/**
 * Проверка является ли файл аудио
 */
export function isAudioFile(filename: string): boolean {
  const ext = getFileExtension(filename);
  return ext in mimeTypes.audio;
}

/**
 * Проверка является ли файл изображением
 */
export function isImageFile(filename: string): boolean {
  const ext = getFileExtension(filename);
  return ext in mimeTypes.image;
}

/**
 * Генерация пути для HLS сегментов
 */
export function generateHLSPath(basePath: string, segmentIndex: number): string {
  return join(basePath, `segment_${segmentIndex.toString().padStart(3, '0')}.ts`);
}

/**
 * Генерация пути для HLS плейлиста
 */
export function generateHLSPlaylistPath(basePath: string): string {
  return join(basePath, 'playlist.m3u8');
}

/**
 * Очистка временных файлов
 */
export function cleanupTempFiles(pattern: string): void {
  try {
    const { execSync } = require('child_process');
    execSync(`rm -rf ${pattern}`, { stdio: 'ignore' });
  } catch (error) {
    console.warn('Failed to cleanup temp files:', error);
  }
}

/**
 * Создание временной папки
 */
export function createTempDir(prefix: string = 'temp'): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 8);
  const tempDir = join(process.cwd(), 'temp', `${prefix}_${timestamp}_${random}`);
  
  ensureDirectoryExists(tempDir);
  return tempDir;
}

/**
 * Получение метаданных файла с кешированием
 */
export function getFileMetadata(filePath: string): { size: number; extension: string; mimeType: string } {
  const metadata = StreamUtils.getFileMetadata(filePath);
  const extension = getFileExtension(filePath);
  const mimeType = getMimeType(filePath);
  
  return {
    size: metadata?.size || 0,
    extension,
    mimeType,
  };
}

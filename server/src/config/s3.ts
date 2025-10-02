import { S3Client } from '@aws-sdk/client-s3';

// Конфигурация S3
export const s3Config = {
  region: process.env.AWS_REGION || 'us-east-1',
  bucketName: process.env.S3_BUCKET_NAME || 'erudit-battle-media',
  baseUrl: process.env.MEDIA_BASE_URL || 'https://media.erudit-battle.com',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
  },
};

// Создаем клиент S3
export const s3Client = new S3Client({
  region: s3Config.region,
  credentials: s3Config.credentials,
});

// Папки в S3
export const s3Folders = {
  uploads: 'uploads',
  processed: 'processed',
  thumbnails: 'thumbnails',
  audio: 'audio',
  hls: 'hls',
  temp: 'temp',
} as const;

// MIME типы для различных форматов
export const mimeTypes = {
  video: {
    mp4: 'video/mp4',
    webm: 'video/webm',
    avi: 'video/x-msvideo',
    mov: 'video/quicktime',
    m3u8: 'application/vnd.apple.mpegurl',
    ts: 'video/mp2t',
  },
  audio: {
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    aac: 'audio/aac',
    ogg: 'audio/ogg',
  },
  image: {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    gif: 'image/gif',
    webp: 'image/webp',
  },
} as const;

// Настройки CORS для S3
export const corsConfig = {
  AllowedHeaders: ['*'],
  AllowedMethods: ['GET', 'PUT', 'POST', 'DELETE', 'HEAD'],
  AllowedOrigins: ['*'],
  ExposeHeaders: ['ETag'],
  MaxAgeSeconds: 3000,
};

// Настройки для подписанных URL
export const signedUrlConfig = {
  defaultExpiration: 120, // 2 минуты (60-180с как требуется)
  maxExpiration: 180, // 3 минуты максимум
  minExpiration: 60, // 1 минута минимум
  mediaPlayExpiration: 120, // 2 минуты для media:play
  mediaStopExpiration: 0, // 0 секунд для media:stop (немедленное истечение)
};

export default s3Config;

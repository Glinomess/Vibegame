import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { s3Config, signedUrlConfig } from '../config/s3.js';

const s3Client = new S3Client({
  region: s3Config.region,
  credentials: s3Config.credentials,
});

const BUCKET_NAME = s3Config.bucketName;
const MEDIA_BASE_URL = s3Config.baseUrl;

/**
 * Сервис для генерации подписанных URL с TTL 60-180 секунд
 */
export class MediaUrlsService {
  private s3Client: S3Client;
  private bucketName: string;

  constructor() {
    this.s3Client = s3Client;
    this.bucketName = BUCKET_NAME;
  }

  /**
   * Генерация подписанного URL для воспроизведения медиа
   * TTL: 60-180 секунд (настраивается в конфиге)
   */
  async generatePlaySignedUrl(mediaKey: string, ttlSeconds?: number): Promise<string> {
    const expiresIn = ttlSeconds || signedUrlConfig.mediaPlayExpiration;
    
    // Ограничиваем TTL в пределах 60-180 секунд
    const clampedTtl = Math.max(
      signedUrlConfig.minExpiration,
      Math.min(signedUrlConfig.maxExpiration, expiresIn)
    );

    const command = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: mediaKey,
    });

    return await getSignedUrl(this.s3Client, command, { expiresIn: clampedTtl });
  }

  /**
   * Генерация подписанного URL для остановки медиа (немедленное истечение)
   */
  async generateStopSignedUrl(mediaKey: string): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: mediaKey,
    });

    return await getSignedUrl(this.s3Client, command, { expiresIn: signedUrlConfig.mediaStopExpiration });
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
   * Проверка, является ли URL подписанным
   */
  isSignedUrl(url: string): boolean {
    return url.includes('X-Amz-Algorithm') && url.includes('X-Amz-Signature');
  }

  /**
   * Проверка валидности подписанного URL
   */
  async validateSignedUrl(url: string): Promise<boolean> {
    try {
      if (!this.isSignedUrl(url)) {
        return false;
      }

      // Проверяем, не истек ли URL
      const urlObj = new URL(url);
      const expiresParam = urlObj.searchParams.get('X-Amz-Expires');
      
      if (expiresParam) {
        const expiresIn = parseInt(expiresParam, 10);
        const now = Math.floor(Date.now() / 1000);
        const createdAt = parseInt(urlObj.searchParams.get('X-Amz-Date') || '0', 10);
        
        if (now > (createdAt + expiresIn)) {
          return false; // URL истек
        }
      }

      return true;
    } catch (error) {
      console.error('Error validating signed URL:', error);
      return false;
    }
  }

  /**
   * Генерация нового подписанного URL для media:play
   * Каждый вызов генерирует новый URL с новым TTL
   */
  async generateNewPlayUrl(originalUrl: string, ttlSeconds?: number): Promise<{
    signedUrl: string;
    expiresIn: number;
    expiresAt: number;
  }> {
    const mediaKey = this.extractS3Key(originalUrl);
    const expiresIn = ttlSeconds || signedUrlConfig.mediaPlayExpiration;
    const signedUrl = await this.generatePlaySignedUrl(mediaKey, expiresIn);
    const expiresAt = Date.now() + (expiresIn * 1000);

    return {
      signedUrl,
      expiresIn,
      expiresAt,
    };
  }
}

export const mediaUrlsService = new MediaUrlsService();

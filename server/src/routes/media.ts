import { Router } from 'express';
import multer from 'multer';
import { mediaService } from '../media/index.js';
import { join, basename } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { z } from 'zod';
import { mediaUploadRateLimit, strictRateLimit } from '../middleware/rate-limit.js';
import { validateMediaLicense, mediaCorsConfig } from '../middleware/security.js';
import { StreamUtils } from '../utils/stream-utils.js';

const router: Router = Router();

// Настройка multer для загрузки файлов
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|mp4|webm|avi|mov|mp3|wav|aac/;
    const extname = allowedTypes.test(file.originalname.toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Неподдерживаемый тип файла'));
    }
  },
});

// Создаем папку для загрузок если её нет
const uploadsDir = join(process.cwd(), 'uploads');
if (!existsSync(uploadsDir)) {
  mkdirSync(uploadsDir, { recursive: true });
}

/**
 * POST /api/media/upload
 * Загрузка медиафайла
 */
router.post('/upload', mediaUploadRateLimit, upload.single('file'), validateMediaLicense, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Файл не найден' });
    }

    const { file } = req;
    const { folder = 'uploads' } = req.body;
    const licenseData = req.body.licenseData; // From validateMediaLicense middleware

    // Генерируем уникальное имя файла
    const timestamp = Date.now();
    const extension = file.originalname.split('.').pop();
    const filename = `${timestamp}_${file.originalname}`;

    // Загружаем в S3
    const url = await mediaService.uploadToS3({
      filename,
      buffer: file.buffer,
      contentType: file.mimetype,
      folder,
    });

    // Create MediaAsset record with license information
    const { prisma } = await import('../prisma.js');
    const mediaAsset = await prisma.mediaAsset.create({
      data: {
        type: file.mimetype.startsWith('video/') ? 'VIDEO' : 
              file.mimetype.startsWith('audio/') ? 'AUDIO' : 'IMAGE',
        url,
        meta: {
          title: licenseData.title || file.originalname,
          author: licenseData.author || 'Unknown',
          source: licenseData.source || 'Upload',
          license: licenseData.license || 'Unknown',
          attribution: licenseData.attribution || null,
          commercialUse: licenseData.commercialUse || false,
          modificationAllowed: licenseData.modificationAllowed || false,
          originalName: file.originalname,
          size: file.size,
          mimeType: file.mimetype,
          uploadedAt: new Date().toISOString(),
        }
      }
    });

    res.json({
      success: true,
      url,
      filename,
      size: file.size,
      type: file.mimetype,
      mediaAsset: {
        id: mediaAsset.id,
        meta: mediaAsset.meta
      }
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Ошибка загрузки файла' });
  }
});

/**
 * POST /api/media/process
 * Обработка медиафайла (конвертация, сжатие, HLS)
 */
router.post('/process', strictRateLimit, async (req, res) => {
  try {
    const { 
      inputUrl, 
      quality = 'medium', 
      format = 'mp4', 
      duration, 
      startTime = 0,
      createHLS = false 
    } = req.body;

    if (!inputUrl) {
      return res.status(400).json({ error: 'URL входного файла не указан' });
    }

    // Скачиваем файл из S3
    const key = inputUrl.replace(process.env.MEDIA_BASE_URL + '/', '');
    const inputPath = await mediaService.downloadFromS3(key);

    const timestamp = Date.now();
    const outputDir = join(process.cwd(), 'temp', `processed_${timestamp}`);
    
    if (!existsSync(outputDir)) {
      mkdirSync(outputDir, { recursive: true });
    }

    let result: any = {};

    if (createHLS) {
      // Создаем HLS плейлист
      const playlistPath = await mediaService.createHLS(inputPath, outputDir, {
        segmentDuration: 10,
        playlistSize: 0,
        bitrate: quality === 'high' ? '3000k' : quality === 'medium' ? '1500k' : '500k',
        resolution: quality === 'high' ? '1920x1080' : quality === 'medium' ? '1280x720' : '640x360'
      });

      // Загружаем HLS файлы в S3
      const hlsFiles = await uploadHLSToS3(outputDir, `processed/${timestamp}`);
      
      result = {
        type: 'hls',
        playlistUrl: hlsFiles.playlistUrl,
        segments: hlsFiles.segments,
      };
    } else {
      // Обычная конвертация
      const outputPath = join(outputDir, `output.${format}`);
      await mediaService.processVideo({
        inputPath,
        outputPath,
        quality,
        format: format as any,
        duration,
        startTime,
      });

      // Загружаем обработанный файл в S3 используя стрим
      const outputBuffer = await StreamUtils.readFileStream(outputPath);
      const outputUrl = await mediaService.uploadToS3({
        filename: `processed_${timestamp}.${format}`,
        buffer: outputBuffer,
        contentType: `video/${format}`,
        folder: 'processed',
      });

      result = {
        type: format,
        url: outputUrl,
      };
    }

    // Очищаем временные файлы
    await mediaService.cleanupTempFiles(`processed_${timestamp}`);

    res.json({
      success: true,
      result,
    });
  } catch (error) {
    console.error('Process error:', error);
    res.status(500).json({ error: 'Ошибка обработки файла' });
  }
});

/**
 * POST /api/media/thumbnail
 * Создание превью изображения
 */
router.post('/thumbnail', async (req, res) => {
  try {
    const { inputUrl, timeOffset = 5 } = req.body;

    if (!inputUrl) {
      return res.status(400).json({ error: 'URL входного файла не указан' });
    }

    // Скачиваем файл из S3
    const key = inputUrl.replace(process.env.MEDIA_BASE_URL + '/', '');
    const inputPath = await mediaService.downloadFromS3(key);

    const timestamp = Date.now();
    const outputDir = join(process.cwd(), 'temp', `thumbnails_${timestamp}`);
    
    if (!existsSync(outputDir)) {
      mkdirSync(outputDir, { recursive: true });
    }

    const outputPath = join(outputDir, `thumbnail_${timestamp}.jpg`);
    await mediaService.createThumbnail(inputPath, outputPath, timeOffset);

    // Загружаем превью в S3
    const thumbnailUrl = await mediaService.uploadToS3({
      filename: `thumbnail_${timestamp}.jpg`,
      buffer: require('fs').readFileSync(outputPath),
      contentType: 'image/jpeg',
      folder: 'thumbnails',
    });

    // Очищаем временные файлы
    await mediaService.cleanupTempFiles(`thumbnails_${timestamp}`);

    res.json({
      success: true,
      thumbnailUrl,
    });
  } catch (error) {
    console.error('Thumbnail error:', error);
    res.status(500).json({ error: 'Ошибка создания превью' });
  }
});

/**
 * POST /api/media/extract-audio
 * Извлечение аудио из видео
 */
router.post('/extract-audio', async (req, res) => {
  try {
    const { inputUrl } = req.body;

    if (!inputUrl) {
      return res.status(400).json({ error: 'URL входного файла не указан' });
    }

    // Скачиваем файл из S3
    const key = inputUrl.replace(process.env.MEDIA_BASE_URL + '/', '');
    const inputPath = await mediaService.downloadFromS3(key);

    const timestamp = Date.now();
    const outputDir = join(process.cwd(), 'temp', `audio_${timestamp}`);
    
    if (!existsSync(outputDir)) {
      mkdirSync(outputDir, { recursive: true });
    }

    const outputPath = join(outputDir, `audio_${timestamp}.mp3`);
    await mediaService.extractAudio(inputPath, outputPath);

    // Загружаем аудио в S3
    const audioUrl = await mediaService.uploadToS3({
      filename: `audio_${timestamp}.mp3`,
      buffer: require('fs').readFileSync(outputPath),
      contentType: 'audio/mpeg',
      folder: 'audio',
    });

    // Очищаем временные файлы
    await mediaService.cleanupTempFiles(`audio_${timestamp}`);

    res.json({
      success: true,
      audioUrl,
    });
  } catch (error) {
    console.error('Extract audio error:', error);
    res.status(500).json({ error: 'Ошибка извлечения аудио' });
  }
});

/**
 * GET /api/media/metadata
 * Получение метаданных медиафайла
 */
router.get('/metadata', async (req, res) => {
  try {
    const { url } = req.query;

    if (!url || typeof url !== 'string') {
      return res.status(400).json({ error: 'URL файла не указан' });
    }

    // Скачиваем файл из S3
    const key = url.replace(process.env.MEDIA_BASE_URL + '/', '');
    const inputPath = await mediaService.downloadFromS3(key);

    const metadata = await mediaService.getMediaMetadata(inputPath);

    // Очищаем временные файлы
    await mediaService.cleanupTempFiles(basename(inputPath));

    res.json({
      success: true,
      metadata,
    });
  } catch (error) {
    console.error('Metadata error:', error);
    res.status(500).json({ error: 'Ошибка получения метаданных' });
  }
});

/**
 * DELETE /api/media/delete
 * Удаление медиафайла
 */
router.delete('/delete', async (req, res) => {
  try {
    const { url } = req.body;

    if (!url) {
      return res.status(400).json({ error: 'URL файла не указан' });
    }

    const key = url.replace(process.env.MEDIA_BASE_URL + '/', '');
    await mediaService.deleteFromS3(key);

    res.json({
      success: true,
      message: 'Файл удален',
    });
  } catch (error) {
    console.error('Delete error:', error);
    res.status(500).json({ error: 'Ошибка удаления файла' });
  }
});

// Вспомогательная функция для загрузки HLS файлов в S3
async function uploadHLSToS3(localDir: string, s3Folder: string) {
  const fs = require('fs');
  const files = fs.readdirSync(localDir);
  const segments: string[] = [];
  let playlistUrl = '';

  for (const file of files) {
    const filePath = join(localDir, file);
    const buffer = await StreamUtils.readFileStream(filePath);
    
    const url = await mediaService.uploadToS3({
      filename: file,
      buffer,
      contentType: file.endsWith('.m3u8') ? 'application/vnd.apple.mpegurl' : 'video/mp2t',
      folder: s3Folder,
    });

    if (file.endsWith('.m3u8')) {
      playlistUrl = url;
    } else {
      segments.push(url);
    }
  }

  return { playlistUrl, segments };
}

// Схемы валидации для подписанных URL
const signedUrlRequestSchema = z.object({
  url: z.string().url(),
  action: z.enum(['play', 'stop']),
});

/**
 * POST /api/media/signed-url
 * Генерация подписанного URL для медиа
 */
router.post('/signed-url', strictRateLimit, async (req, res) => {
  try {
    const { url, action } = signedUrlRequestSchema.parse(req.body);

    // Извлекаем ключ S3 из URL
    const key = mediaService.extractS3Key(url);
    
    let signedUrl: string;
    
    if (action === 'play') {
      signedUrl = await mediaService.getMediaPlaySignedUrl(key);
    } else if (action === 'stop') {
      signedUrl = await mediaService.getMediaStopSignedUrl(key);
    } else {
      return res.status(400).json({ error: 'Неверное действие' });
    }

    res.json({
      success: true,
      signedUrl,
      action,
      expiresIn: action === 'play' ? 120 : 0, // 2 минуты для play, 0 для stop
    });
  } catch (error) {
    console.error('Signed URL error:', error);
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Неверные параметры', details: error.issues });
    } else {
      res.status(500).json({ error: 'Ошибка генерации подписанного URL' });
    }
  }
});

/**
 * POST /api/media/validate-url
 * Проверка валидности подписанного URL
 */
router.post('/validate-url', async (req, res) => {
  try {
    const { url } = req.body;

    if (!url || typeof url !== 'string') {
      return res.status(400).json({ error: 'URL не указан' });
    }

    const isValid = mediaService.isSignedUrl(url);
    
    res.json({
      success: true,
      isValid,
      isSigned: isValid,
    });
  } catch (error) {
    console.error('Validate URL error:', error);
    res.status(500).json({ error: 'Ошибка проверки URL' });
  }
});

export default router;

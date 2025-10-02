import { Router } from 'express';
import { z } from 'zod';
import { mediaUrlsService } from '../services/mediaUrls.js';
import { strictRateLimit } from '../middleware/rate-limit.js';

const router: Router = Router();

// Схемы валидации
const playRequestSchema = z.object({
  url: z.string().url('Неверный формат URL'),
  ttl: z.number().min(60).max(180).optional(), // TTL в секундах, 60-180
});

const stopRequestSchema = z.object({
  url: z.string().url('Неверный формат URL'),
});

/**
 * POST /api/media/play
 * Генерация нового подписанного URL для воспроизведения медиа
 * TTL: 60-180 секунд (по умолчанию 120)
 */
router.post('/play', strictRateLimit, async (req, res) => {
  try {
    const { url, ttl } = playRequestSchema.parse(req.body);

    // Генерируем новый подписанный URL
    const result = await mediaUrlsService.generateNewPlayUrl(url, ttl);

    res.json({
      success: true,
      signedUrl: result.signedUrl,
      expiresIn: result.expiresIn,
      expiresAt: result.expiresAt,
      originalUrl: url,
    });
  } catch (error) {
    console.error('Media play URL generation error:', error);
    
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: 'Неверные параметры',
        details: error.issues,
      });
    }

    res.status(500).json({
      success: false,
      error: 'Ошибка генерации URL для воспроизведения',
    });
  }
});

/**
 * POST /api/media/stop
 * Генерация подписанного URL для остановки медиа (немедленное истечение)
 */
router.post('/stop', strictRateLimit, async (req, res) => {
  try {
    const { url } = stopRequestSchema.parse(req.body);

    const mediaKey = mediaUrlsService.extractS3Key(url);
    const signedUrl = await mediaUrlsService.generateStopSignedUrl(mediaKey);

    res.json({
      success: true,
      signedUrl,
      expiresIn: 0, // Немедленное истечение
      originalUrl: url,
    });
  } catch (error) {
    console.error('Media stop URL generation error:', error);
    
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: 'Неверные параметры',
        details: error.issues,
      });
    }

    res.status(500).json({
      success: false,
      error: 'Ошибка генерации URL для остановки',
    });
  }
});

/**
 * POST /api/media/validate
 * Проверка валидности подписанного URL
 */
router.post('/validate', strictRateLimit, async (req, res) => {
  try {
    const { url } = z.object({ url: z.string().url() }).parse(req.body);

    const isValid = await mediaUrlsService.validateSignedUrl(url);

    res.json({
      success: true,
      isValid,
      url,
    });
  } catch (error) {
    console.error('Media URL validation error:', error);
    
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: 'Неверные параметры',
        details: error.issues,
      });
    }

    res.status(500).json({
      success: false,
      error: 'Ошибка проверки URL',
    });
  }
});

export default router;

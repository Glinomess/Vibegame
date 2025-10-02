import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma.js';
import { strictRateLimit } from '../middleware/rate-limit.js';

const router: Router = Router();

// Схемы валидации
const bindMediaToQuestionSchema = z.object({
  questionId: z.string(),
  assetId: z.string(),
  field: z.enum(['clipId', 'stillId']).optional(),
});

const bulkBindMediaSchema = z.object({
  bindings: z.array(z.object({
    questionId: z.string(),
    assetId: z.string(),
    field: z.enum(['clipId', 'stillId']).optional(),
  })).min(1).max(100),
});

const queryQuestionsSchema = z.object({
  type: z.enum(['MELODY', 'SCENE']).optional(),
  packId: z.string().optional(),
  status: z.enum(['bound', 'unbound', 'all']).optional(),
  search: z.string().optional(),
  page: z.number().min(1).optional(),
  limit: z.number().min(1).max(100).optional(),
});

/**
 * GET /api/admin/questions/media-binding
 * Получение вопросов для привязки медиа
 */
router.get('/', strictRateLimit, async (req, res) => {
  try {
    const query = queryQuestionsSchema.parse(req.query);
    
    const {
      type,
      packId,
      status = 'all',
      search,
      page = 1,
      limit = 50,
    } = query;

    // Строим условия фильтрации
    const where: any = {};

    if (type) {
      where.type = type;
    }

    if (packId) {
      where.packId = packId;
    }

    if (search) {
      where.OR = [
        { id: { contains: search, mode: 'insensitive' } },
        { 'payload.prompt': { contains: search, mode: 'insensitive' } },
      ];
    }

    // Получаем вопросы
    const questions = await prisma.question.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        type: true,
        locale: true,
        category: true,
        difficulty: true,
        payload: true,
        packId: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    // Определяем статус привязки для каждого вопроса
    const questionsWithBindingStatus = questions.map(question => {
      let currentMediaId: string | undefined;
      let isBound = false;

      if (question.type === 'MELODY') {
        currentMediaId = question.payload?.clipId;
        isBound = !!(currentMediaId && !currentMediaId.startsWith('placeholder-'));
      } else if (question.type === 'SCENE') {
        currentMediaId = question.payload?.stillId || question.payload?.clipId;
        isBound = !!(currentMediaId && !currentMediaId.startsWith('placeholder-'));
      }

      return {
        ...question,
        currentMediaId,
        isBound,
      };
    });

    // Фильтруем по статусу привязки
    let filteredQuestions = questionsWithBindingStatus;
    if (status === 'bound') {
      filteredQuestions = questionsWithBindingStatus.filter(q => q.isBound);
    } else if (status === 'unbound') {
      filteredQuestions = questionsWithBindingStatus.filter(q => !q.isBound);
    }

    res.json({
      success: true,
      questions: filteredQuestions,
      pagination: {
        page,
        limit,
        total: filteredQuestions.length,
      },
    });
  } catch (error) {
    console.error('Get questions for media binding error:', error);
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Неверные параметры запроса', details: error.issues });
    } else {
      res.status(500).json({ error: 'Ошибка получения вопросов' });
    }
  }
});

/**
 * POST /api/admin/questions/:questionId/media
 * Привязка медиа к вопросу
 */
router.post('/:questionId/media', strictRateLimit, async (req, res) => {
  try {
    const { questionId } = req.params;
    const { assetId, field } = bindMediaToQuestionSchema.parse(req.body);

    // Проверяем существование вопроса
    const question = await prisma.question.findUnique({
      where: { id: questionId },
    });

    if (!question) {
      return res.status(404).json({ error: 'Вопрос не найден' });
    }

    // Проверяем существование медиа-актива
    const asset = await prisma.mediaAsset.findUnique({
      where: { id: assetId },
    });

    if (!asset) {
      return res.status(404).json({ error: 'Медиа-актив не найден' });
    }

    // Определяем поле для привязки
    let bindingField = field;
    if (!bindingField) {
      bindingField = question.type === 'MELODY' ? 'clipId' : 'stillId';
    }

    // Проверяем совместимость типа медиа с типом вопроса
    if (question.type === 'MELODY' && asset.type !== 'AUDIO') {
      return res.status(400).json({ error: 'К вопросу MELODY можно привязать только аудио' });
    }

    if (question.type === 'SCENE' && !['VIDEO', 'IMAGE'].includes(asset.type)) {
      return res.status(400).json({ error: 'К вопросу SCENE можно привязать только видео или изображения' });
    }

    // Обновляем вопрос
    const updatedPayload = {
      ...question.payload,
      [bindingField]: assetId,
    };

    const updatedQuestion = await prisma.question.update({
      where: { id: questionId },
      data: {
        payload: updatedPayload,
        updatedAt: new Date(),
      },
    });

    res.json({
      success: true,
      question: {
        id: updatedQuestion.id,
        type: updatedQuestion.type,
        currentMediaId: assetId,
        isBound: true,
      },
      asset: {
        id: asset.id,
        type: asset.type,
        url: asset.url,
        meta: asset.meta,
      },
    });
  } catch (error) {
    console.error('Bind media to question error:', error);
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Неверные данные', details: error.issues });
    } else {
      res.status(500).json({ error: 'Ошибка привязки медиа к вопросу' });
    }
  }
});

/**
 * DELETE /api/admin/questions/:questionId/media
 * Отвязка медиа от вопроса
 */
router.delete('/:questionId/media', strictRateLimit, async (req, res) => {
  try {
    const { questionId } = req.params;
    const { field } = req.body;

    // Проверяем существование вопроса
    const question = await prisma.question.findUnique({
      where: { id: questionId },
    });

    if (!question) {
      return res.status(404).json({ error: 'Вопрос не найден' });
    }

    // Определяем поле для отвязки
    let bindingField = field;
    if (!bindingField) {
      bindingField = question.type === 'MELODY' ? 'clipId' : 'stillId';
    }

    // Обновляем вопрос, удаляя привязку
    const updatedPayload = {
      ...question.payload,
      [bindingField]: `placeholder-${Date.now()}`,
    };

    const updatedQuestion = await prisma.question.update({
      where: { id: questionId },
      data: {
        payload: updatedPayload,
        updatedAt: new Date(),
      },
    });

    res.json({
      success: true,
      question: {
        id: updatedQuestion.id,
        type: updatedQuestion.type,
        currentMediaId: undefined,
        isBound: false,
      },
    });
  } catch (error) {
    console.error('Unbind media from question error:', error);
    res.status(500).json({ error: 'Ошибка отвязки медиа от вопроса' });
  }
});

/**
 * POST /api/admin/questions/bulk-bind-media
 * Массовая привязка медиа к вопросам
 */
router.post('/bulk-bind-media', strictRateLimit, async (req, res) => {
  try {
    const { bindings } = bulkBindMediaSchema.parse(req.body);

    const results = [];
    const errors = [];

    for (const binding of bindings) {
      try {
        // Проверяем существование вопроса
        const question = await prisma.question.findUnique({
          where: { id: binding.questionId },
        });

        if (!question) {
          errors.push({
            questionId: binding.questionId,
            error: 'Вопрос не найден',
          });
          continue;
        }

        // Проверяем существование медиа-актива
        const asset = await prisma.mediaAsset.findUnique({
          where: { id: binding.assetId },
        });

        if (!asset) {
          errors.push({
            questionId: binding.questionId,
            error: 'Медиа-актив не найден',
          });
          continue;
        }

        // Определяем поле для привязки
        const bindingField = binding.field || (question.type === 'MELODY' ? 'clipId' : 'stillId');

        // Проверяем совместимость типа медиа с типом вопроса
        if (question.type === 'MELODY' && asset.type !== 'AUDIO') {
          errors.push({
            questionId: binding.questionId,
            error: 'К вопросу MELODY можно привязать только аудио',
          });
          continue;
        }

        if (question.type === 'SCENE' && !['VIDEO', 'IMAGE'].includes(asset.type)) {
          errors.push({
            questionId: binding.questionId,
            error: 'К вопросу SCENE можно привязать только видео или изображения',
          });
          continue;
        }

        // Обновляем вопрос
        const updatedPayload = {
          ...question.payload,
          [bindingField]: binding.assetId,
        };

        await prisma.question.update({
          where: { id: binding.questionId },
          data: {
            payload: updatedPayload,
            updatedAt: new Date(),
          },
        });

        results.push({
          questionId: binding.questionId,
          assetId: binding.assetId,
          success: true,
        });
      } catch (error) {
        errors.push({
          questionId: binding.questionId,
          error: error instanceof Error ? error.message : 'Неизвестная ошибка',
        });
      }
    }

    res.json({
      success: true,
      results,
      errors,
      summary: {
        total: bindings.length,
        successful: results.length,
        failed: errors.length,
      },
    });
  } catch (error) {
    console.error('Bulk bind media to questions error:', error);
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Неверные данные', details: error.issues });
    } else {
      res.status(500).json({ error: 'Ошибка массовой привязки медиа к вопросам' });
    }
  }
});

/**
 * GET /api/admin/questions/:questionId/media
 * Получение информации о привязанном медиа
 */
router.get('/:questionId/media', strictRateLimit, async (req, res) => {
  try {
    const { questionId } = req.params;

    // Получаем вопрос
    const question = await prisma.question.findUnique({
      where: { id: questionId },
    });

    if (!question) {
      return res.status(404).json({ error: 'Вопрос не найден' });
    }

    // Определяем ID привязанного медиа
    let mediaId: string | undefined;
    if (question.type === 'MELODY') {
      mediaId = question.payload?.clipId;
    } else if (question.type === 'SCENE') {
      mediaId = question.payload?.stillId || question.payload?.clipId;
    }

    if (!mediaId || mediaId.startsWith('placeholder-')) {
      return res.json({
        success: true,
        hasMedia: false,
        mediaId: null,
        asset: null,
      });
    }

    // Получаем информацию о медиа-активе
    const asset = await prisma.mediaAsset.findUnique({
      where: { id: mediaId },
    });

    if (!asset) {
      return res.json({
        success: true,
        hasMedia: false,
        mediaId: null,
        asset: null,
      });
    }

    res.json({
      success: true,
      hasMedia: true,
      mediaId,
      asset: {
        id: asset.id,
        type: asset.type,
        url: asset.url,
        durationMs: asset.durationMs,
        meta: asset.meta,
      },
    });
  } catch (error) {
    console.error('Get question media error:', error);
    res.status(500).json({ error: 'Ошибка получения информации о медиа' });
  }
});

/**
 * GET /api/admin/questions/media-binding/stats
 * Получение статистики привязки медиа к вопросам
 */
router.get('/stats', strictRateLimit, async (req, res) => {
  try {
    const [
      totalQuestions,
      questionsByType,
      boundQuestions,
      unboundQuestions,
      questionsByPack,
    ] = await Promise.all([
      prisma.question.count(),
      prisma.question.groupBy({
        by: ['type'],
        _count: { type: true },
      }),
      prisma.question.count({
        where: {
          OR: [
            { 'payload.clipId': { not: { startsWith: 'placeholder-' } } },
            { 'payload.stillId': { not: { startsWith: 'placeholder-' } } },
          ],
        },
      }),
      prisma.question.count({
        where: {
          AND: [
            { 'payload.clipId': { startsWith: 'placeholder-' } },
            { 'payload.stillId': { startsWith: 'placeholder-' } },
          ],
        },
      }),
      prisma.question.groupBy({
        by: ['packId'],
        _count: { packId: true },
        where: {
          packId: { not: null },
        },
      }),
    ]);

    res.json({
      success: true,
      stats: {
        totalQuestions,
        questionsByType: questionsByType.reduce((acc, item) => {
          acc[item.type] = item._count.type;
          return acc;
        }, {} as Record<string, number>),
        boundQuestions,
        unboundQuestions,
        bindingRate: totalQuestions > 0 ? Math.round((boundQuestions / totalQuestions) * 100) : 0,
        questionsByPack: questionsByPack.reduce((acc, item) => {
          acc[item.packId || 'unknown'] = item._count.packId;
          return acc;
        }, {} as Record<string, number>),
      },
    });
  } catch (error) {
    console.error('Get media binding stats error:', error);
    res.status(500).json({ error: 'Ошибка получения статистики привязки медиа' });
  }
});

export default router;

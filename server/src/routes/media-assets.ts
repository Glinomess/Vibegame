import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma.js';
import { mediaService } from '../media/index.js';
import { strictRateLimit } from '../middleware/rate-limit.js';
import { validateMediaLicense } from '../middleware/security.js';

const router: Router = Router();

// Схемы валидации
const createMediaAssetSchema = z.object({
  type: z.enum(['AUDIO', 'VIDEO', 'IMAGE']),
  url: z.string().url(),
  durationMs: z.number().optional(),
  meta: z.object({
    title: z.string().optional(),
    description: z.string().optional(),
    tags: z.array(z.string()).optional(),
    category: z.string().optional(),
    rating: z.number().min(0).max(5).optional(),
    status: z.enum(['active', 'archived', 'processing', 'error']).optional(),
    searchable: z.boolean().optional(),
    isPrivate: z.boolean().optional(),
    format: z.string().optional(),
    size: z.number().optional(),
    author: z.string().optional(),
    source: z.string().optional(),
    license: z.string().optional(),
    attribution: z.string().optional(),
    commercialUse: z.boolean().optional(),
    modificationAllowed: z.boolean().optional(),
  }).optional(),
});

const updateMediaAssetSchema = z.object({
  meta: z.object({
    title: z.string().optional(),
    description: z.string().optional(),
    tags: z.array(z.string()).optional(),
    category: z.string().optional(),
    rating: z.number().min(0).max(5).optional(),
    status: z.enum(['active', 'archived', 'processing', 'error']).optional(),
    searchable: z.boolean().optional(),
    isPrivate: z.boolean().optional(),
  }).optional(),
});

const queryMediaAssetsSchema = z.object({
  search: z.string().optional(),
  type: z.enum(['AUDIO', 'VIDEO', 'IMAGE']).optional(),
  status: z.enum(['active', 'archived', 'processing', 'error']).optional(),
  category: z.string().optional(),
  tags: z.string().optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'title', 'size', 'duration']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
  page: z.number().min(1).optional(),
  limit: z.number().min(1).max(100).optional(),
});

const bulkDeleteSchema = z.object({
  assetIds: z.array(z.string()).min(1).max(50),
});

const bulkUpdateSchema = z.object({
  assetIds: z.array(z.string()).min(1).max(50),
  updates: z.object({
    status: z.enum(['active', 'archived', 'processing', 'error']).optional(),
    category: z.string().optional(),
    tags: z.array(z.string()).optional(),
  }),
});

/**
 * GET /api/admin/media
 * Получение списка медиа-активов с фильтрацией и пагинацией
 */
router.get('/', strictRateLimit, async (req, res) => {
  try {
    const query = queryMediaAssetsSchema.parse(req.query);
    
    const {
      search,
      type,
      status,
      category,
      tags,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      page = 1,
      limit = 20,
    } = query;

    // Строим условия фильтрации
    const where: any = {};

    if (search) {
      where.OR = [
        { id: { contains: search, mode: 'insensitive' } },
        { 'meta.title': { contains: search, mode: 'insensitive' } },
        { 'meta.description': { contains: search, mode: 'insensitive' } },
        { 'meta.tags': { hasSome: [search] } },
      ];
    }

    if (type) {
      where.type = type;
    }

    if (status) {
      where['meta.status'] = status;
    }

    if (category) {
      where['meta.category'] = category;
    }

    if (tags) {
      const tagArray = tags.split(',').map(tag => tag.trim());
      where['meta.tags'] = { hasSome: tagArray };
    }

    // Строим сортировку
    const orderBy: any = {};
    if (sortBy === 'title') {
      orderBy['meta.title'] = sortOrder;
    } else if (sortBy === 'size') {
      orderBy['meta.size'] = sortOrder;
    } else if (sortBy === 'duration') {
      orderBy.durationMs = sortOrder;
    } else {
      orderBy[sortBy] = sortOrder;
    }

    // Выполняем запрос с пагинацией
    const [assets, total] = await Promise.all([
      prisma.mediaAsset.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.mediaAsset.count({ where }),
    ]);

    // Преобразуем данные для фронтенда
    const formattedAssets = assets.map(asset => ({
      id: asset.id,
      type: asset.type,
      url: asset.url,
      durationMs: asset.durationMs,
      meta: asset.meta || {},
    }));

    res.json({
      success: true,
      assets: formattedAssets,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Get media assets error:', error);
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Неверные параметры запроса', details: error.issues });
    } else {
      res.status(500).json({ error: 'Ошибка получения медиа-активов' });
    }
  }
});

/**
 * GET /api/admin/media/:id
 * Получение конкретного медиа-актива
 */
router.get('/:id', strictRateLimit, async (req, res) => {
  try {
    const { id } = req.params;

    const asset = await prisma.mediaAsset.findUnique({
      where: { id },
    });

    if (!asset) {
      return res.status(404).json({ error: 'Медиа-актив не найден' });
    }

    res.json({
      success: true,
      asset: {
        id: asset.id,
        type: asset.type,
        url: asset.url,
        durationMs: asset.durationMs,
        meta: asset.meta || {},
      },
    });
  } catch (error) {
    console.error('Get media asset error:', error);
    res.status(500).json({ error: 'Ошибка получения медиа-актива' });
  }
});

/**
 * POST /api/admin/media
 * Создание нового медиа-актива
 */
router.post('/', strictRateLimit, validateMediaLicense, async (req, res) => {
  try {
    const data = createMediaAssetSchema.parse(req.body);
    const licenseData = req.body.licenseData; // From validateMediaLicense middleware

    // Объединяем метаданные с данными лицензии
    const meta = {
      ...data.meta,
      ...licenseData,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const asset = await prisma.mediaAsset.create({
      data: {
        type: data.type,
        url: data.url,
        durationMs: data.durationMs,
        meta,
      },
    });

    res.status(201).json({
      success: true,
      asset: {
        id: asset.id,
        type: asset.type,
        url: asset.url,
        durationMs: asset.durationMs,
        meta: asset.meta || {},
      },
    });
  } catch (error) {
    console.error('Create media asset error:', error);
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Неверные данные', details: error.issues });
    } else {
      res.status(500).json({ error: 'Ошибка создания медиа-актива' });
    }
  }
});

/**
 * PUT /api/admin/media/:id
 * Обновление медиа-актива
 */
router.put('/:id', strictRateLimit, async (req, res) => {
  try {
    const { id } = req.params;
    const data = updateMediaAssetSchema.parse(req.body);

    // Проверяем существование актива
    const existingAsset = await prisma.mediaAsset.findUnique({
      where: { id },
    });

    if (!existingAsset) {
      return res.status(404).json({ error: 'Медиа-актив не найден' });
    }

    // Обновляем метаданные
    const updatedMeta = {
      ...existingAsset.meta,
      ...data.meta,
      updatedAt: new Date().toISOString(),
    };

    const asset = await prisma.mediaAsset.update({
      where: { id },
      data: {
        meta: updatedMeta,
      },
    });

    res.json({
      success: true,
      asset: {
        id: asset.id,
        type: asset.type,
        url: asset.url,
        durationMs: asset.durationMs,
        meta: asset.meta || {},
      },
    });
  } catch (error) {
    console.error('Update media asset error:', error);
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Неверные данные', details: error.issues });
    } else {
      res.status(500).json({ error: 'Ошибка обновления медиа-актива' });
    }
  }
});

/**
 * DELETE /api/admin/media/:id
 * Удаление медиа-актива
 */
router.delete('/:id', strictRateLimit, async (req, res) => {
  try {
    const { id } = req.params;

    // Проверяем существование актива
    const asset = await prisma.mediaAsset.findUnique({
      where: { id },
    });

    if (!asset) {
      return res.status(404).json({ error: 'Медиа-актив не найден' });
    }

    // Удаляем файл из S3
    try {
      const key = mediaService.extractS3Key(asset.url);
      await mediaService.deleteFromS3(key);
    } catch (s3Error) {
      console.warn('Failed to delete from S3:', s3Error);
      // Продолжаем удаление из базы данных даже если S3 удаление не удалось
    }

    // Удаляем запись из базы данных
    await prisma.mediaAsset.delete({
      where: { id },
    });

    res.json({
      success: true,
      message: 'Медиа-актив удален',
    });
  } catch (error) {
    console.error('Delete media asset error:', error);
    res.status(500).json({ error: 'Ошибка удаления медиа-актива' });
  }
});

/**
 * POST /api/admin/media/bulk-delete
 * Массовое удаление медиа-активов
 */
router.post('/bulk-delete', strictRateLimit, async (req, res) => {
  try {
    const { assetIds } = bulkDeleteSchema.parse(req.body);

    // Получаем активы для удаления
    const assets = await prisma.mediaAsset.findMany({
      where: { id: { in: assetIds } },
    });

    if (assets.length === 0) {
      return res.status(404).json({ error: 'Медиа-активы не найдены' });
    }

    // Удаляем файлы из S3
    const s3Deletions = assets.map(async (asset) => {
      try {
        const key = mediaService.extractS3Key(asset.url);
        await mediaService.deleteFromS3(key);
      } catch (error) {
        console.warn(`Failed to delete ${asset.id} from S3:`, error);
      }
    });

    await Promise.all(s3Deletions);

    // Удаляем записи из базы данных
    const result = await prisma.mediaAsset.deleteMany({
      where: { id: { in: assetIds } },
    });

    res.json({
      success: true,
      message: `Удалено ${result.count} медиа-активов`,
      deletedCount: result.count,
    });
  } catch (error) {
    console.error('Bulk delete media assets error:', error);
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Неверные данные', details: error.issues });
    } else {
      res.status(500).json({ error: 'Ошибка массового удаления медиа-активов' });
    }
  }
});

/**
 * POST /api/admin/media/bulk-update
 * Массовое обновление медиа-активов
 */
router.post('/bulk-update', strictRateLimit, async (req, res) => {
  try {
    const { assetIds, updates } = bulkUpdateSchema.parse(req.body);

    // Проверяем существование активов
    const existingAssets = await prisma.mediaAsset.findMany({
      where: { id: { in: assetIds } },
    });

    if (existingAssets.length === 0) {
      return res.status(404).json({ error: 'Медиа-активы не найдены' });
    }

    // Обновляем метаданные
    const updatedMeta = {
      ...updates,
      updatedAt: new Date().toISOString(),
    };

    const result = await prisma.mediaAsset.updateMany({
      where: { id: { in: assetIds } },
      data: {
        meta: updatedMeta,
      },
    });

    res.json({
      success: true,
      message: `Обновлено ${result.count} медиа-активов`,
      updatedCount: result.count,
    });
  } catch (error) {
    console.error('Bulk update media assets error:', error);
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Неверные данные', details: error.issues });
    } else {
      res.status(500).json({ error: 'Ошибка массового обновления медиа-активов' });
    }
  }
});

/**
 * GET /api/admin/media/stats
 * Получение статистики медиа-активов
 */
router.get('/stats', strictRateLimit, async (req, res) => {
  try {
    const [
      totalAssets,
      assetsByType,
      assetsByStatus,
      recentAssets,
      totalSize,
    ] = await Promise.all([
      prisma.mediaAsset.count(),
      prisma.mediaAsset.groupBy({
        by: ['type'],
        _count: { type: true },
      }),
      prisma.mediaAsset.groupBy({
        by: ['meta.status'],
        _count: { 'meta.status': true },
      }),
      prisma.mediaAsset.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          type: true,
          'meta.title': true,
          createdAt: true,
        },
      }),
      prisma.mediaAsset.aggregate({
        _sum: { 'meta.size': true },
      }),
    ]);

    res.json({
      success: true,
      stats: {
        totalAssets,
        assetsByType: assetsByType.reduce((acc, item) => {
          acc[item.type] = item._count.type;
          return acc;
        }, {} as Record<string, number>),
        assetsByStatus: assetsByStatus.reduce((acc, item) => {
          const status = item['meta.status'] || 'active';
          acc[status] = item._count['meta.status'];
          return acc;
        }, {} as Record<string, number>),
        recentAssets,
        totalSize: totalSize._sum['meta.size'] || 0,
      },
    });
  } catch (error) {
    console.error('Get media assets stats error:', error);
    res.status(500).json({ error: 'Ошибка получения статистики медиа-активов' });
  }
});

/**
 * POST /api/admin/media/:id/duplicate
 * Дублирование медиа-актива
 */
router.post('/:id/duplicate', strictRateLimit, async (req, res) => {
  try {
    const { id } = req.params;

    const originalAsset = await prisma.mediaAsset.findUnique({
      where: { id },
    });

    if (!originalAsset) {
      return res.status(404).json({ error: 'Медиа-актив не найден' });
    }

    // Создаем копию с новым ID
    const duplicatedAsset = await prisma.mediaAsset.create({
      data: {
        type: originalAsset.type,
        url: originalAsset.url,
        durationMs: originalAsset.durationMs,
        meta: {
          ...originalAsset.meta,
          title: `${originalAsset.meta?.title || 'Copy'} (Copy)`,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      },
    });

    res.status(201).json({
      success: true,
      asset: {
        id: duplicatedAsset.id,
        type: duplicatedAsset.type,
        url: duplicatedAsset.url,
        durationMs: duplicatedAsset.durationMs,
        meta: duplicatedAsset.meta || {},
      },
    });
  } catch (error) {
    console.error('Duplicate media asset error:', error);
    res.status(500).json({ error: 'Ошибка дублирования медиа-актива' });
  }
});

export default router;

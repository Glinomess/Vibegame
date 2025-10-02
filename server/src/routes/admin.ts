import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma.js';
import { validateQuestion, Question } from '../schemas/question-schemas.js';
import { RoundType, Locale, MediaType, QuestionStatus } from '@prisma/client';
import { MediaService } from '../media/index.js';
import { QALinter } from '../services/qa-linter.js';
import { ModerationService } from '../services/moderation.js';
import { DifficultyBalancer } from '../services/difficulty-balancer.js';
import multer from 'multer';
import { join } from 'path';
import { mkdirSync } from 'fs';
import { strictRateLimit, mediaUploadRateLimit } from '../middleware/rate-limit.js';
import { validateMediaLicense } from '../middleware/security.js';
import { StreamUtils } from '../utils/stream-utils.js';
import mediaAssetsRouter from './media-assets.js';
import mediaQuestionBindingRouter from './media-question-binding.js';

const router: Router = Router();

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /mp4|mp3|wav|aac|m4a|webm|avi|mov|jpg|jpeg|png|gif|webp/;
    const extname = allowedTypes.test(file.originalname.toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Неподдерживаемый тип файла'));
    }
  }
});

// Initialize services
const mediaService = new MediaService();
const qaLinter = new QALinter();
const moderationService = new ModerationService();
const difficultyBalancer = new DifficultyBalancer();

// Import questions from JSON/CSV
router.post('/questions/import', strictRateLimit, async (req, res) => {
  try {
    const { questions: questionsData, packId, packName, packData } = req.body;
    
    if (!Array.isArray(questionsData)) {
      return res.status(400).json({ error: 'Questions must be an array' });
    }

    const valid: Question[] = [];
    const errors: Array<{ index: number; msg: string }> = [];

    questionsData.forEach((item, index) => {
      const isValid = validateQuestion(item);
      if (isValid) {
        try {
          // Normalize payload based on question type
          const normalizedPayload = normalizeQuestionPayload(item.type, item.payload) as Record<string, unknown>;
          valid.push({ 
            ...item, 
            payload: normalizedPayload,
            difficulty: item.difficulty ?? 0,
            tags: item.tags ?? [],
            packId: packId || null,
            packName: packName || null,
            status: 'DRAFT' as QuestionStatus
          });
        } catch (error) {
          errors.push({ 
            index, 
            msg: error instanceof Error ? error.message : 'Invalid payload' 
          });
        }
      } else {
        const errorMessages = validateQuestion.errors?.map(err => 
          `${err.instancePath || 'root'}: ${err.message}`
        ).join(', ') || 'Validation failed';
        errors.push({ index, msg: errorMessages });
      }
    });

    let packCatalogId = null;

    // Create or update pack catalog entry if packData is provided
    if (packData && packId) {
      try {
        const existingPack = await prisma.packCatalog.findUnique({
          where: { packId }
        });

        if (existingPack) {
          // Update existing pack
          const updatedPack = await prisma.packCatalog.update({
            where: { packId },
            data: {
              name: packData.name || existingPack.name,
              description: packData.description || existingPack.description,
              locale: packData.locale || existingPack.locale,
              version: packData.version || existingPack.version,
              category: packData.category || existingPack.category,
              difficulty: packData.difficulty || existingPack.difficulty,
              tags: packData.tags || existingPack.tags,
              metadata: {
                ...existingPack.metadata as any,
                author: packData.author,
                lastImported: new Date().toISOString(),
                questionCount: valid.length
              }
            }
          });
          packCatalogId = updatedPack.id;
        } else {
          // Create new pack
          const newPack = await prisma.packCatalog.create({
            data: {
              packId,
              name: packData.name || packName || 'Unnamed Pack',
              description: packData.description,
              locale: packData.locale || 'ru',
              version: packData.version || '1.0.0',
              category: packData.category || 'General',
              difficulty: packData.difficulty || 0,
              tags: packData.tags || [],
              status: 'DRAFT',
              metadata: {
                author: packData.author,
                lastImported: new Date().toISOString(),
                questionCount: valid.length,
                source: 'import'
              }
            }
          });
          packCatalogId = newPack.id;
        }
      } catch (error) {
        console.error('Error creating/updating pack catalog:', error);
        // Continue with question import even if pack creation fails
      }
    }

    if (valid.length) {
      await prisma.question.createMany({
        data: valid.map((question) => ({
          type: question.type,
          locale: question.locale,
          category: question.category,
          difficulty: question.difficulty,
          payload: question.payload as any,
          source: question.source,
          tags: question.tags,
          packId: question.packId,
          packName: question.packName,
          packCatalogId: packCatalogId,
          status: question.status,
        })),
      });
    }

    res.json({ 
      inserted: valid.length, 
      errors,
      packId: packId || null,
      packName: packName || null,
      packCatalogId
    });
  } catch (error) {
    console.error('Import error:', error);
    res.status(500).json({ error: 'Import failed' });
  }
});

// Export questions as JSON
router.get('/questions/export', async (req, res) => {
  try {
    const { type, locale, category } = req.query;
    
    const questions = await prisma.question.findMany({
      where: {
        ...(type ? { type: type as RoundType } : {}),
        ...(locale ? { locale: locale as Locale } : {}),
        ...(category ? { 
          category: { 
            equals: category as string, 
            mode: 'insensitive' 
          } 
        } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename="questions-export.json"');
    res.json(questions);
  } catch (error) {
    console.error('Export error:', error);
    res.status(500).json({ error: 'Export failed' });
  }
});

// Get questions with filtering
router.get('/questions', async (req, res) => {
  try {
    const { type, locale, category, difficulty, limit = 50, offset = 0 } = req.query;
    
    // Build filters
    const where: any = {};
    if (type) where.type = type;
    if (locale) where.locale = locale;
    if (category) where.category = { equals: category, mode: 'insensitive' };
    if (difficulty) where.difficulty = Number(difficulty);

    // Get questions
    const [questions, total] = await Promise.all([
      prisma.question.findMany({
        where,
        take: Number(limit),
        skip: Number(offset),
        orderBy: { createdAt: 'desc' }
      }),
      prisma.question.count({ where })
    ]);

    res.json({
      questions,
      total,
      hasMore: Number(offset) + questions.length < total
    });
  } catch (error) {
    console.error('Get questions error:', error);
    res.status(500).json({ error: 'Failed to get questions' });
  }
});

// Get question statistics
router.get('/questions/stats', async (req, res) => {
  try {
    const stats = await prisma.question.groupBy({
      by: ['type', 'locale'],
      _count: { id: true },
    });

    const total = await prisma.question.count();
    
    res.json({
      total,
      byType: stats.reduce((acc, stat) => {
        const key = `${stat.type}-${stat.locale}`;
        acc[key] = stat._count.id;
        return acc;
      }, {} as Record<string, number>),
    });
  } catch (error) {
    console.error('Stats error:', error);
    res.status(500).json({ error: 'Failed to get statistics' });
  }
});

// Delete questions
router.delete('/questions', async (req, res) => {
  try {
    const { ids } = req.body;
    
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'ids array is required' });
    }

    const result = await prisma.question.deleteMany({
      where: { id: { in: ids } },
    });

    res.json({ deleted: result.count });
  } catch (error) {
    console.error('Delete error:', error);
    res.status(500).json({ error: 'Delete failed' });
  }
});

// Helper function to normalize question payloads
function normalizeQuestionPayload(type: RoundType, payload: unknown): Record<string, unknown> {
  switch (type) {
    case RoundType.BLITZ:
      return normalizeBlitzPayload(payload);
    case RoundType.FACT_MYTH:
      return normalizeFactMythPayload(payload);
    case RoundType.TIMELINE:
      return normalizeTimelinePayload(payload);
    case RoundType.ODD_ONE_OUT:
      return normalizeOddOneOutPayload(payload);
    case RoundType.COMMON_LINK:
      return normalizeCommonLinkPayload(payload);
    case RoundType.GEOMAP:
      return normalizeGeoMapPayload(payload);
    case RoundType.FINAL:
      return normalizeFinalPayload(payload);
    case RoundType.MELODY:
      return normalizeMelodyPayload(payload);
    case RoundType.SCENE:
      return normalizeScenePayload(payload);
    default:
      return payload as Record<string, unknown>;
  }
}

function normalizeBlitzPayload(payload: unknown): Record<string, unknown> {
  const data = payload as any;
  return {
    prompt: data.prompt || '',
    options: data.options || [],
    answerIndex: data.answerIndex || 0,
    answer: data.answer || '',
    explanation: data.explanation || null,
    clipId: data.clipId || null,
  };
}

function normalizeFactMythPayload(payload: unknown): Record<string, unknown> {
  const data = payload as any;
  return {
    statement: data.statement || '',
    isFact: data.isFact || false,
    explanation: data.explanation || null,
    factLabel: data.factLabel || 'Fact',
    mythLabel: data.mythLabel || 'Myth',
    clipId: data.clipId || null,
  };
}

function normalizeTimelinePayload(payload: unknown): Record<string, unknown> {
  const data = payload as any;
  return {
    prompt: data.prompt || '',
    items: data.items || [],
    clipId: data.clipId || null,
  };
}

function normalizeOddOneOutPayload(payload: unknown): Record<string, unknown> {
  const data = payload as any;
  return {
    prompt: data.prompt || '',
    items: data.items || [],
    oddIndex: data.oddIndex || 0,
    explanation: data.explanation || null,
    clipId: data.clipId || null,
  };
}

function normalizeCommonLinkPayload(payload: unknown): Record<string, unknown> {
  const data = payload as any;
  return {
    prompt: data.prompt || '',
    items: data.items || [],
    answer: data.answer || '',
    synonyms: data.synonyms || [],
    hint: data.hint || null,
    explanation: data.explanation || null,
    clipId: data.clipId || null,
  };
}

function normalizeGeoMapPayload(payload: unknown): Record<string, unknown> {
  const data = payload as any;
  return {
    prompt: data.prompt || '',
    answer: data.answer || { lat: 0, lng: 0 },
    toleranceKm: data.toleranceKm || 100,
    explanation: data.explanation || null,
    clipId: data.clipId || null,
  };
}

function normalizeFinalPayload(payload: unknown): Record<string, unknown> {
  const data = payload as any;
  return {
    prompt: data.prompt || '',
    questionType: data.questionType || 'blitz',
    options: data.options || [],
    answerIndex: data.answerIndex || 0,
    statement: data.statement || '',
    isFact: data.isFact || false,
    answer: data.answer || '',
    synonyms: data.synonyms || [],
    explanation: data.explanation || null,
    clipId: data.clipId || null,
  };
}

function normalizeMelodyPayload(payload: unknown): Record<string, unknown> {
  const data = payload as any;
  return {
    prompt: data.prompt || '',
    clipId: data.clipId || '',
    answer: data.answer || '',
    explanation: data.explanation || null,
  };
}

function normalizeScenePayload(payload: unknown): Record<string, unknown> {
  const data = payload as any;
  return {
    prompt: data.prompt || '',
    stillId: data.stillId || '',
    answer: data.answer || '',
    explanation: data.explanation || null,
  };
}

// Media upload endpoint
router.post('/media/upload', mediaUploadRateLimit, upload.single('file'), validateMediaLicense, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Файл не загружен' });
    }

    const { type } = req.body;
    const licenseData = req.body.licenseData; // From validateMediaLicense middleware
    
    if (!type || !['AUDIO', 'VIDEO', 'IMAGE'].includes(type)) {
      return res.status(400).json({ error: 'Неверный тип медиа' });
    }

    // Create temp directory
    const tempDir = join(process.cwd(), 'temp', 'uploads');
    mkdirSync(tempDir, { recursive: true });

    // Save uploaded file temporarily using stream
    const tempPath = join(tempDir, `${Date.now()}_${req.file.originalname}`);
    await StreamUtils.writeFileStream(tempPath, req.file.buffer);

    let mediaUrl: string;
    let mediaType: MediaType;

    if (type === 'AUDIO' || type === 'VIDEO') {
      // Generate HLS with 2-second segments
      const outputDir = join(tempDir, `hls_${Date.now()}`);
      mkdirSync(outputDir, { recursive: true });

      const playlistPath = await mediaService.createHLS(tempPath, outputDir, {
        segmentDuration: 2, // 2-second segments as requested
        playlistSize: 0,
        bitrate: '1500k',
        resolution: type === 'VIDEO' ? '1280x720' : undefined
      });

      // Upload HLS files to S3
      const hlsFiles = await uploadHLSToS3(outputDir, `media/${type.toLowerCase()}/${Date.now()}`);
      mediaUrl = hlsFiles.playlistUrl;
      mediaType = type as MediaType;

      // Cleanup temp files
      await mediaService.cleanupTempFiles(`hls_${Date.now()}`);
    } else {
      // For images, upload directly
      const imageUrl = await mediaService.uploadToS3({
        filename: req.file.originalname,
        buffer: req.file.buffer,
        contentType: req.file.mimetype,
        folder: `media/images/${Date.now()}`,
      });
      mediaUrl = imageUrl;
      mediaType = type as MediaType;
    }

    // Create MediaAsset record
    const mediaAsset = await prisma.mediaAsset.create({
      data: {
        type: mediaType,
        url: mediaUrl,
        meta: {
          title: licenseData.title || req.file.originalname,
          author: licenseData.author || 'Unknown',
          source: licenseData.source || 'Upload',
          license: licenseData.license || 'Unknown',
          attribution: licenseData.attribution || null,
          commercialUse: licenseData.commercialUse || false,
          modificationAllowed: licenseData.modificationAllowed || false,
          originalName: req.file.originalname,
          size: req.file.size,
          mimeType: req.file.mimetype,
          uploadedAt: new Date().toISOString(),
        }
      }
    });

    // Cleanup temp file
    require('fs').unlinkSync(tempPath);

    res.json({
      success: true,
      mediaAsset: {
        id: mediaAsset.id,
        type: mediaAsset.type,
        url: mediaAsset.url,
        meta: mediaAsset.meta,
        createdAt: mediaAsset.createdAt
      }
    });

  } catch (error) {
    console.error('Media upload error:', error);
    res.status(500).json({ error: 'Ошибка загрузки медиа' });
  }
});

// Helper function to upload HLS files to S3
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

// Get media assets
router.get('/media', async (req, res) => {
  try {
    const { type, limit = 50, offset = 0 } = req.query;
    
    const mediaAssets = await prisma.mediaAsset.findMany({
      where: type ? { type: type as MediaType } : {},
      orderBy: { createdAt: 'desc' },
      take: Number(limit),
      skip: Number(offset),
    });

    const total = await prisma.mediaAsset.count({
      where: type ? { type: type as MediaType } : {},
    });

    res.json({
      mediaAssets,
      total,
      hasMore: Number(offset) + mediaAssets.length < total
    });
  } catch (error) {
    console.error('Get media assets error:', error);
    res.status(500).json({ error: 'Ошибка получения медиа' });
  }
});

// Get single media asset
router.get('/media/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const mediaAsset = await prisma.mediaAsset.findUnique({
      where: { id }
    });

    if (!mediaAsset) {
      return res.status(404).json({ error: 'Медиа не найдено' });
    }

    res.json(mediaAsset);
  } catch (error) {
    console.error('Get media asset error:', error);
    res.status(500).json({ error: 'Ошибка получения медиа' });
  }
});

// Delete media asset
router.delete('/media/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const mediaAsset = await prisma.mediaAsset.findUnique({
      where: { id }
    });

    if (!mediaAsset) {
      return res.status(404).json({ error: 'Медиа не найдено' });
    }

    // TODO: Delete files from S3
    await prisma.mediaAsset.delete({
      where: { id }
    });

    res.json({ success: true });
  } catch (error) {
    console.error('Delete media asset error:', error);
    res.status(500).json({ error: 'Ошибка удаления медиа' });
  }
});

// Link media asset to question
router.post('/questions/:questionId/media', async (req, res) => {
  try {
    const { questionId } = req.params;
    const { mediaAssetId, field = 'clipId' } = req.body;
    
    if (!mediaAssetId) {
      return res.status(400).json({ error: 'mediaAssetId required' });
    }

    // Verify question exists
    const question = await prisma.question.findUnique({
      where: { id: questionId }
    });

    if (!question) {
      return res.status(404).json({ error: 'Question not found' });
    }

    // Verify media asset exists
    const mediaAsset = await prisma.mediaAsset.findUnique({
      where: { id: mediaAssetId }
    });

    if (!mediaAsset) {
      return res.status(404).json({ error: 'Media asset not found' });
    }

    // Update question payload with media reference
    const currentPayload = question.payload as Record<string, unknown>;
    const updatedPayload = {
      ...currentPayload,
      [field]: mediaAssetId
    };

    const updatedQuestion = await prisma.question.update({
      where: { id: questionId },
      data: { payload: updatedPayload as any }
    });

    res.json({
      success: true,
      question: {
        id: updatedQuestion.id,
        type: updatedQuestion.type,
        payload: updatedQuestion.payload
      },
      mediaAsset: {
        id: mediaAsset.id,
        type: mediaAsset.type,
        url: mediaAsset.url,
        meta: mediaAsset.meta
      }
    });

  } catch (error) {
    console.error('Link media to question error:', error);
    res.status(500).json({ error: 'Ошибка привязки медиа к вопросу' });
  }
});

// Unlink media asset from question
router.delete('/questions/:questionId/media', async (req, res) => {
  try {
    const { questionId } = req.params;
    const { field = 'clipId' } = req.body;
    
    // Verify question exists
    const question = await prisma.question.findUnique({
      where: { id: questionId }
    });

    if (!question) {
      return res.status(404).json({ error: 'Question not found' });
    }

    // Update question payload to remove media reference
    const currentPayload = question.payload as Record<string, unknown>;
    const updatedPayload = {
      ...currentPayload,
      [field]: null
    };

    const updatedQuestion = await prisma.question.update({
      where: { id: questionId },
      data: { payload: updatedPayload as any }
    });

    res.json({
      success: true,
      question: {
        id: updatedQuestion.id,
        type: updatedQuestion.type,
        payload: updatedQuestion.payload
      }
    });

  } catch (error) {
    console.error('Unlink media from question error:', error);
    res.status(500).json({ error: 'Ошибка отвязки медиа от вопроса' });
  }
});

// Get questions with placeholder media
router.get('/questions/placeholder-media', async (req, res) => {
  try {
    const { type, packId, limit = 50, offset = 0 } = req.query;
    
    // Build where clause for placeholder media
    const whereClause: any = {
      OR: [
        {
          type: 'MELODY',
          payload: {
            path: ['clipId'],
            string_contains: 'placeholder-audio'
          }
        },
        {
          type: 'SCENE',
          payload: {
            path: ['stillId'],
            string_contains: 'placeholder-video'
          }
        }
      ]
    };

    // Add type filter if specified
    if (type === 'MELODY') {
      whereClause.OR = [whereClause.OR[0]];
    } else if (type === 'SCENE') {
      whereClause.OR = [whereClause.OR[1]];
    }

    // Add pack filter if specified
    if (packId) {
      whereClause.packId = packId;
    }

    const questions = await prisma.question.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      take: Number(limit),
      skip: Number(offset),
      select: {
        id: true,
        type: true,
        locale: true,
        category: true,
        difficulty: true,
        payload: true,
        packId: true,
        createdAt: true,
        updatedAt: true
      }
    });

    const total = await prisma.question.count({
      where: whereClause
    });

    // Process questions to extract media requirements
    const processedQuestions = questions.map(question => {
      const payload = question.payload as any;
      let mediaField = '';
      let placeholderValue = '';
      
      if (question.type === 'MELODY' && payload.clipId) {
        mediaField = 'clipId';
        placeholderValue = payload.clipId;
      } else if (question.type === 'SCENE' && payload.stillId) {
        mediaField = 'stillId';
        placeholderValue = payload.stillId;
      }

      return {
        ...question,
        mediaField,
        placeholderValue,
        needsReplacement: placeholderValue.includes('placeholder-')
      };
    });

    res.json({
      questions: processedQuestions,
      total,
      hasMore: Number(offset) + questions.length < total
    });

  } catch (error) {
    console.error('Get placeholder media questions error:', error);
    res.status(500).json({ error: 'Ошибка получения вопросов с placeholder медиа' });
  }
});

// Replace placeholder media with actual media asset
router.post('/questions/:questionId/replace-media', async (req, res) => {
  try {
    const { questionId } = req.params;
    const { mediaAssetId } = req.body;
    
    if (!mediaAssetId) {
      return res.status(400).json({ error: 'mediaAssetId required' });
    }

    // Verify question exists
    const question = await prisma.question.findUnique({
      where: { id: questionId }
    });

    if (!question) {
      return res.status(404).json({ error: 'Question not found' });
    }

    // Verify media asset exists
    const mediaAsset = await prisma.mediaAsset.findUnique({
      where: { id: mediaAssetId }
    });

    if (!mediaAsset) {
      return res.status(404).json({ error: 'Media asset not found' });
    }

    // Determine the correct field based on question type and media type
    let field = '';
    if (question.type === 'MELODY' && mediaAsset.type === 'AUDIO') {
      field = 'clipId';
    } else if (question.type === 'SCENE' && mediaAsset.type === 'IMAGE') {
      field = 'stillId';
    } else {
      return res.status(400).json({ 
        error: `Invalid media type ${mediaAsset.type} for question type ${question.type}` 
      });
    }

    // Update question payload with media reference
    const currentPayload = question.payload as Record<string, unknown>;
    const updatedPayload = {
      ...currentPayload,
      [field]: mediaAssetId,
      isPlaceholder: false,
      requiresReplacement: false
    };

    const updatedQuestion = await prisma.question.update({
      where: { id: questionId },
      data: { payload: updatedPayload as any }
    });

    res.json({
      success: true,
      question: {
        id: updatedQuestion.id,
        type: updatedQuestion.type,
        payload: updatedQuestion.payload
      },
      mediaAsset: {
        id: mediaAsset.id,
        type: mediaAsset.type,
        url: mediaAsset.url,
        meta: mediaAsset.meta
      }
    });

  } catch (error) {
    console.error('Replace placeholder media error:', error);
    res.status(500).json({ error: 'Ошибка замены placeholder медиа' });
  }
});

// QA Linter Routes
router.post('/qa/analyze-question/:questionId', async (req, res) => {
  try {
    const { questionId } = req.params;
    
    const question = await prisma.question.findUnique({
      where: { id: questionId }
    });
    
    if (!question) {
      return res.status(404).json({ error: 'Question not found' });
    }
    
    const result = await qaLinter.analyzeQuestion(question);
    res.json(result);
  } catch (error) {
    console.error('QA analysis error:', error);
    res.status(500).json({ error: 'QA analysis failed' });
  }
});

router.post('/qa/analyze-pack/:packId', async (req, res) => {
  try {
    const { packId } = req.params;
    
    const result = await qaLinter.analyzePack(packId);
    res.json(result);
  } catch (error) {
    console.error('Pack QA analysis error:', error);
    res.status(500).json({ error: 'Pack QA analysis failed' });
  }
});

// Moderation Routes
router.get('/moderation/dashboard', async (req, res) => {
  try {
    const dashboard = await moderationService.getModerationDashboard();
    res.json(dashboard);
  } catch (error) {
    console.error('Moderation dashboard error:', error);
    res.status(500).json({ error: 'Failed to get moderation dashboard' });
  }
});

router.get('/moderation/questions/:status', async (req, res) => {
  try {
    const { status } = req.params;
    const { type, locale, category, packId, limit, offset } = req.query;
    
    const result = await moderationService.getQuestionsByStatus(status as QuestionStatus, {
      type: type as string,
      locale: locale as string,
      category: category as string,
      packId: packId as string,
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined
    });
    
    res.json(result);
  } catch (error) {
    console.error('Get questions by status error:', error);
    res.status(500).json({ error: 'Failed to get questions' });
  }
});

router.post('/moderation/moderate', async (req, res) => {
  try {
    const { questionId, action, moderatorId, comment, qaIssues } = req.body;
    
    const result = await moderationService.moderateQuestion({
      questionId,
      action,
      moderatorId,
      comment,
      qaIssues
    });
    
    res.json(result);
  } catch (error) {
    console.error('Moderation error:', error);
    res.status(500).json({ error: 'Moderation failed' });
  }
});

router.post('/moderation/moderate-pack/:packId', async (req, res) => {
  try {
    const { packId } = req.params;
    const { action, moderatorId } = req.body;
    
    const result = await moderationService.moderatePack(packId, moderatorId, action);
    res.json(result);
  } catch (error) {
    console.error('Pack moderation error:', error);
    res.status(500).json({ error: 'Pack moderation failed' });
  }
});

router.post('/moderation/bulk-moderate', async (req, res) => {
  try {
    const { questionIds, action, moderatorId, comment } = req.body;
    
    const result = await moderationService.bulkModerate(questionIds, action, moderatorId, comment);
    res.json(result);
  } catch (error) {
    console.error('Bulk moderation error:', error);
    res.status(500).json({ error: 'Bulk moderation failed' });
  }
});

router.get('/moderation/pack-stats/:packId', async (req, res) => {
  try {
    const { packId } = req.params;
    
    const result = await moderationService.getPackStatistics(packId);
    if (!result) {
      return res.status(404).json({ error: 'Pack not found' });
    }
    
    res.json(result);
  } catch (error) {
    console.error('Pack statistics error:', error);
    res.status(500).json({ error: 'Failed to get pack statistics' });
  }
});

// Validation Routes - 3.3 Валидации/предупреждения
router.get('/validation/question/:questionId', async (req, res) => {
  try {
    const { questionId } = req.params;
    
    const validation = await moderationService.getQuestionValidation(questionId);
    if (!validation) {
      return res.status(404).json({ error: 'Question not found' });
    }
    
    res.json(validation);
  } catch (error) {
    console.error('Get question validation error:', error);
    res.status(500).json({ error: 'Failed to get question validation' });
  }
});

router.get('/validation/pack/:packId', async (req, res) => {
  try {
    const { packId } = req.params;
    
    const validation = await moderationService.getPackValidation(packId);
    if (!validation) {
      return res.status(404).json({ error: 'Pack not found' });
    }
    
    res.json(validation);
  } catch (error) {
    console.error('Get pack validation error:', error);
    res.status(500).json({ error: 'Failed to get pack validation' });
  }
});

// Difficulty Balancing Routes
router.get('/difficulty/strategies', async (req, res) => {
  try {
    const strategies = difficultyBalancer.getStrategies();
    res.json(strategies);
  } catch (error) {
    console.error('Get strategies error:', error);
    res.status(500).json({ error: 'Failed to get strategies' });
  }
});

router.get('/difficulty/analyze-pack/:packId', async (req, res) => {
  try {
    const { packId } = req.params;
    const { strategy = 'balanced' } = req.query;
    
    const result = await difficultyBalancer.analyzePackBalance(packId, strategy as string);
    res.json(result);
  } catch (error) {
    console.error('Pack balance analysis error:', error);
    res.status(500).json({ error: 'Pack balance analysis failed' });
  }
});

router.post('/difficulty/auto-balance/:packId', async (req, res) => {
  try {
    const { packId } = req.params;
    const { strategy = 'balanced', dryRun = true } = req.body;
    
    const result = await difficultyBalancer.autoBalancePack(packId, strategy, dryRun);
    res.json(result);
  } catch (error) {
    console.error('Auto-balance error:', error);
    res.status(500).json({ error: 'Auto-balance failed' });
  }
});

router.get('/difficulty/analyze-all-packs', async (req, res) => {
  try {
    const result = await difficultyBalancer.analyzeAllPacks();
    res.json(result);
  } catch (error) {
    console.error('Analyze all packs error:', error);
    res.status(500).json({ error: 'Failed to analyze all packs' });
  }
});

router.get('/difficulty/suggestions/:packId', async (req, res) => {
  try {
    const { packId } = req.params;
    const { strategy = 'balanced' } = req.query;
    
    const result = await difficultyBalancer.suggestPackImprovements(packId, strategy as string);
    res.json(result);
  } catch (error) {
    console.error('Pack suggestions error:', error);
    res.status(500).json({ error: 'Failed to get pack suggestions' });
  }
});

// Media Audit Routes
router.get('/audit/media-placeholders', async (req, res) => {
  try {
    const { packId, type, limit = 100, offset = 0 } = req.query;
    
    // Build where clause for placeholder media detection
    const whereClause: any = {
      OR: [
        // MELODY questions with placeholder clipId
        {
          type: 'MELODY',
          payload: {
            path: ['clipId'],
            string_contains: 'placeholder-'
          }
        },
        // SCENE questions with placeholder stillId
        {
          type: 'SCENE',
          payload: {
            path: ['stillId'],
            string_contains: 'placeholder-'
          }
        }
      ]
    };

    // Add type filter if specified
    if (type === 'MELODY') {
      whereClause.OR = [whereClause.OR[0]];
    } else if (type === 'SCENE') {
      whereClause.OR = [whereClause.OR[1]];
    }

    // Add pack filter if specified
    if (packId) {
      whereClause.packId = packId;
    }

    // Get questions with placeholder media
    const questions = await prisma.question.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      take: Number(limit),
      skip: Number(offset),
      select: {
        id: true,
        type: true,
        locale: true,
        category: true,
        difficulty: true,
        payload: true,
        packId: true,
        packName: true,
        createdAt: true,
        updatedAt: true
      }
    });

    // Get total count for pagination
    const total = await prisma.question.count({
      where: whereClause
    });

    // Process questions to extract placeholder information
    const processedQuestions = questions.map(question => {
      const payload = question.payload as any;
      let mediaField = '';
      let placeholderValue = '';
      let mediaType = '';
      
      if (question.type === 'MELODY' && payload.clipId) {
        mediaField = 'clipId';
        placeholderValue = payload.clipId;
        mediaType = 'AUDIO';
      } else if (question.type === 'SCENE' && payload.stillId) {
        mediaField = 'stillId';
        placeholderValue = payload.stillId;
        mediaType = 'IMAGE';
      }

      return {
        id: question.id,
        type: question.type,
        locale: question.locale,
        category: question.category,
        difficulty: question.difficulty,
        packId: question.packId,
        packName: question.packName,
        mediaField,
        placeholderValue,
        mediaType,
        isPlaceholder: payload.isPlaceholder || false,
        requiresReplacement: payload.requiresReplacement || false,
        createdAt: question.createdAt,
        updatedAt: question.updatedAt
      };
    });

    // Group by pack for summary
    const packSummary = processedQuestions.reduce((acc, question) => {
      const packId = question.packId || 'unknown';
      if (!acc[packId]) {
        acc[packId] = {
          packId,
          packName: question.packName || 'Unknown Pack',
          totalQuestions: 0,
          placeholderQuestions: 0,
          byType: {
            MELODY: 0,
            SCENE: 0
          }
        };
      }
      acc[packId].totalQuestions++;
      acc[packId].placeholderQuestions++;
      if (question.type === 'MELODY') {
        acc[packId].byType.MELODY++;
      } else if (question.type === 'SCENE') {
        acc[packId].byType.SCENE++;
      }
      return acc;
    }, {} as Record<string, any>);

    // Calculate statistics
    const stats = {
      totalQuestions: total,
      placeholderQuestions: processedQuestions.length,
      byType: {
        MELODY: processedQuestions.filter(q => q.type === 'MELODY').length,
        SCENE: processedQuestions.filter(q => q.type === 'SCENE').length
      },
      byPack: Object.values(packSummary),
      hasMore: Number(offset) + questions.length < total
    };

    res.json({
      success: true,
      stats,
      questions: processedQuestions,
      pagination: {
        limit: Number(limit),
        offset: Number(offset),
        total,
        hasMore: stats.hasMore
      }
    });

  } catch (error) {
    console.error('Media placeholder audit error:', error);
    res.status(500).json({ 
      success: false,
      error: 'Failed to audit media placeholders',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Подключаем роуты для управления медиа-активами
router.use('/media', mediaAssetsRouter);

// Подключаем роуты для привязки медиа к вопросам
router.use('/questions', mediaQuestionBindingRouter);

export default router;

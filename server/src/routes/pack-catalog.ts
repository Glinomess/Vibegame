import { Router } from 'express';
import { PackCatalogService } from '../services/pack-catalog';
import { PackStatus, ValidationType, Locale } from '@prisma/client';

const router: Router = Router();
const packCatalogService = new PackCatalogService();

/**
 * GET /api/pack-catalog
 * Get packs with filtering and pagination
 */
router.get('/', async (req, res) => {
  try {
    const {
      locale,
      category,
      difficulty,
      tags,
      status,
      search,
      page = 1,
      limit = 20
    } = req.query;

    const filters = {
      locale: locale as Locale,
      category: category as string,
      difficulty: difficulty ? parseInt(difficulty as string) : undefined,
      tags: tags ? (tags as string).split(',') : undefined,
      status: status as PackStatus,
      search: search as string
    };

    const result = await packCatalogService.getPacks(
      filters,
      parseInt(page as string),
      parseInt(limit as string)
    );

    res.json(result);
  } catch (error) {
    console.error('Error fetching packs:', error);
    res.status(500).json({ error: 'Failed to fetch packs' });
  }
});

/**
 * GET /api/pack-catalog/:packId
 * Get specific pack by ID
 */
router.get('/:packId', async (req, res) => {
  try {
    const { packId } = req.params;
    const pack = await packCatalogService.getPackById(packId);

    if (!pack) {
      return res.status(404).json({ error: 'Pack not found' });
    }

    res.json(pack);
  } catch (error) {
    console.error('Error fetching pack:', error);
    res.status(500).json({ error: 'Failed to fetch pack' });
  }
});

/**
 * POST /api/pack-catalog
 * Create a new pack
 */
router.post('/', async (req, res) => {
  try {
    const packData = req.body;
    const pack = await packCatalogService.createPack(packData);

    res.status(201).json(pack);
  } catch (error) {
    console.error('Error creating pack:', error);
    res.status(500).json({ error: 'Failed to create pack' });
  }
});

/**
 * PUT /api/pack-catalog/:packId/status
 * Update pack status
 */
router.put('/:packId/status', async (req, res) => {
  try {
    const { packId } = req.params;
    const { status } = req.body;

    if (!Object.values(PackStatus).includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const pack = await packCatalogService.updatePackStatus(packId, status);

    if (!pack) {
      return res.status(404).json({ error: 'Pack not found' });
    }

    res.json(pack);
  } catch (error) {
    console.error('Error updating pack status:', error);
    res.status(500).json({ error: 'Failed to update pack status' });
  }
});

/**
 * POST /api/pack-catalog/:packId/validate
 * Validate a pack
 */
router.post('/:packId/validate', async (req, res) => {
  try {
    const { packId } = req.params;
    const { validatorId } = req.body;

    const validationResults = await packCatalogService.validatePack(packId, validatorId);

    res.json({
      packId,
      validationResults,
      summary: {
        totalValidations: validationResults.length,
        passed: validationResults.filter(r => r.status === 'PASSED').length,
        warnings: validationResults.filter(r => r.status === 'WARNING').length,
        failed: validationResults.filter(r => r.status === 'FAILED').length,
        averageScore: validationResults.reduce((sum, r) => sum + (r.score || 0), 0) / validationResults.length
      }
    });
  } catch (error) {
    console.error('Error validating pack:', error);
    res.status(500).json({ error: 'Failed to validate pack' });
  }
});

/**
 * GET /api/pack-catalog/:packId/validations
 * Get pack validation history
 */
router.get('/:packId/validations', async (req, res) => {
  try {
    const { packId } = req.params;
    const { type, status, limit = 50 } = req.query;

    // This would need to be implemented in the service
    // For now, return a placeholder response
    res.json({
      packId,
      validations: [],
      message: 'Validation history endpoint - to be implemented'
    });
  } catch (error) {
    console.error('Error fetching pack validations:', error);
    res.status(500).json({ error: 'Failed to fetch pack validations' });
  }
});

/**
 * GET /api/pack-catalog/metrics/overview
 * Get pack metrics overview
 */
router.get('/metrics/overview', async (req, res) => {
  try {
    const { period = 'weekly', days = 7 } = req.query;
    
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(endDate.getDate() - parseInt(days as string));

    const metrics = await packCatalogService.getMetrics(
      period as string,
      startDate,
      endDate
    );

    // Calculate totals
    const totals = metrics.reduce((acc, metric) => ({
      totalPacks: acc.totalPacks + metric.totalPacks,
      validatedPacks: acc.validatedPacks + metric.validatedPacks,
      criticalErrors: acc.criticalErrors + metric.criticalErrors,
      warnings: acc.warnings + metric.warnings
    }), { totalPacks: 0, validatedPacks: 0, criticalErrors: 0, warnings: 0 });

    res.json({
      period,
      dateRange: { startDate, endDate },
      totals,
      dailyMetrics: metrics,
      kpi: {
        validationRate: totals.totalPacks > 0 ? (totals.validatedPacks / totals.totalPacks) * 100 : 0,
        criticalErrorRate: totals.validatedPacks > 0 ? (totals.criticalErrors / totals.validatedPacks) * 100 : 0,
        warningRate: totals.validatedPacks > 0 ? (totals.warnings / totals.validatedPacks) * 100 : 0
      }
    });
  } catch (error) {
    console.error('Error fetching metrics:', error);
    res.status(500).json({ error: 'Failed to fetch metrics' });
  }
});

/**
 * GET /api/pack-catalog/categories
 * Get available categories
 */
router.get('/meta/categories', async (req, res) => {
  try {
    // This would query the database for unique categories
    // For now, return a static list
    const categories = [
      'Geography',
      'History',
      'Science',
      'Literature',
      'Sports',
      'Music',
      'Movies',
      'General Knowledge',
      'Technology',
      'Art'
    ];

    res.json({ categories });
  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

/**
 * GET /api/pack-catalog/tags
 * Get available tags
 */
router.get('/meta/tags', async (req, res) => {
  try {
    // This would query the database for unique tags
    // For now, return a static list
    const tags = [
      'beginner',
      'intermediate',
      'advanced',
      'expert',
      'educational',
      'entertainment',
      'competitive',
      'team-building',
      'trivia',
      'quiz'
    ];

    res.json({ tags });
  } catch (error) {
    console.error('Error fetching tags:', error);
    res.status(500).json({ error: 'Failed to fetch tags' });
  }
});

export default router;

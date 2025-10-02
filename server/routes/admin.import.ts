import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../src/prisma.js';
import { PackSchema } from '../schemas/pack.schema.js';
import { QuestionSchema } from '../schemas/question.schema.js';

const r: Router = Router();

// Pack import endpoint
r.post('/api/admin/questions/import', async (req, res) => {
  try {
    const body = req.body; // может быть один пак или массив
    const packs = Array.isArray(body) ? body : [body];

    const results = [];
    for (const p of packs) {
      const parsed = PackSchema.safeParse(p);
      if (!parsed.success) {
        results.push({ 
          id: p?.id || 'unknown', 
          ok: false, 
          errors: parsed.error.flatten() 
        });
        continue;
      }

      const pack = parsed.data;
      
      // Upsert pack
      await prisma.pack.upsert({
        where: { id: pack.id },
        update: {
          titleRu: pack.name, // Using name as titleRu for now
          titleEn: pack.name, // Using name as titleEn for now
          rounds: pack as any, // Store the full pack as rounds JSON
          locale: pack.locale ?? 'mixed',
          categories: pack.category || '',
          status: 'draft'
        },
        create: {
          id: pack.id,
          titleRu: pack.name,
          titleEn: pack.name,
          rounds: pack as any,
          locale: pack.locale ?? 'mixed',
          categories: pack.category || '',
          status: 'draft'
        }
      });

      // Optionally: denormalize questions into Question table
      // (if you prefer to query by type/locale without parsing JSON)
      if (pack.questions && Array.isArray(pack.questions)) {
        for (const question of pack.questions) {
          const questionParsed = QuestionSchema.safeParse(question);
          if (questionParsed.success) {
            const q = questionParsed.data;
            await prisma.question.upsert({
              where: { 
                id: q.id 
              },
              update: {
                type: q.type,
                locale: q.locale,
                category: q.category || '',
                difficulty: q.difficulty || 1,
                payload: q.payload as any,
                source: q.source || 'pack_import',
                tags: (q.tags || []).join(','),
                packId: pack.id
              },
              create: {
                id: q.id,
                type: q.type,
                locale: q.locale,
                category: q.category || '',
                difficulty: q.difficulty || 1,
                payload: q.payload as any,
                source: q.source || 'pack_import',
                tags: (q.tags || []).join(','),
                packId: pack.id
              }
            });
          }
        }
      }

      results.push({ id: pack.id, ok: true });
    }

    res.json({ ok: true, results });
  } catch (error) {
    console.error('Pack import error:', error);
    res.status(500).json({ 
      ok: false, 
      error: 'Internal server error during pack import',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Pack export endpoint
r.get('/api/admin/questions/export', async (req, res) => {
  try {
    const { packId, format = 'json' } = req.query;
    
    if (packId) {
      // Export specific pack
      const pack = await prisma.pack.findUnique({
        where: { id: packId as string },
        include: {
          questions: true
        }
      });
      
      if (!pack) {
        return res.status(404).json({ error: 'Pack not found' });
      }
      
      // Reconstruct pack from database
      const packData = {
        id: pack.id,
        name: pack.titleRu || pack.titleEn || 'Untitled Pack',
        description: '',
        locale: pack.locale || 'mixed',
        version: '1.0.0',
        category: pack.categories || '',
        questions: pack.questions.map(q => ({
          id: q.id,
          type: q.type,
          locale: q.locale,
          category: q.category,
          difficulty: q.difficulty,
          payload: q.payload,
          source: q.source,
          tags: q.tags ? q.tags.split(',') : []
        })),
        createdAt: pack.createdAt,
        updatedAt: pack.updatedAt
      };
      
      if (format === 'json') {
        res.json(packData);
      } else {
        res.status(400).json({ error: 'Unsupported format' });
      }
    } else {
      // Export all packs summary
      const packs = await prisma.pack.findMany({
        select: {
          id: true,
          titleRu: true,
          titleEn: true,
          locale: true,
          categories: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          _count: {
            select: {
              questions: true
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      });
      
      const packSummaries = packs.map(pack => ({
        id: pack.id,
        name: pack.titleRu || pack.titleEn || 'Untitled Pack',
        locale: pack.locale,
        category: pack.categories,
        status: pack.status,
        questionCount: pack._count.questions,
        createdAt: pack.createdAt,
        updatedAt: pack.updatedAt
      }));
      
      res.json({ packs: packSummaries });
    }
  } catch (error) {
    console.error('Pack export error:', error);
    res.status(500).json({ 
      error: 'Internal server error during pack export',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Pack validation endpoint
r.post('/api/admin/questions/validate', async (req, res) => {
  try {
    const body = req.body;
    const packs = Array.isArray(body) ? body : [body];

    const results = [];
    for (const p of packs) {
      const parsed = PackSchema.safeParse(p);
      results.push({
        id: p?.id || 'unknown',
        isValid: parsed.success,
        errors: parsed.success ? [] : parsed.error.flatten().fieldErrors,
        warnings: [] // Could add warning logic here
      });
    }

    res.json({ results });
  } catch (error) {
    console.error('Pack validation error:', error);
    res.status(500).json({ 
      error: 'Internal server error during pack validation',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export default r;
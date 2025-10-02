import 'dotenv/config';
import { randomUUID } from 'node:crypto';

// Initialize Sentry first
import { initSentry, sentryRequestHandler, sentryTracingMiddleware } from './config/sentry.js';
initSentry();

// Initialize PostHog
import { initPostHog } from './utils/posthog.js';
initPostHog();

// Initialize monitoring middleware (moved after imports)

import cors from 'cors';
import express, { Request, Response, NextFunction } from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { Locale, ParticipantRole, RoomStatus, RoundType, Prisma } from '@prisma/client';
import { z } from 'zod';
import { joinSchema, createRoomSchema, questionInputSchema, questionQuerySchema, JoinInput } from './validation/questions.js';
import { validateQuestion, Question } from './schemas/question-schemas.js';
import { finalSubmissionSchema } from '../schemas/final.js';

import { prisma } from './prisma.js';
import { redis } from './redis.js';
import { secrets } from './config/secrets.js';
import { generateRoomCode } from './utils/code.js';
import { scoreAnswer } from './scoring.js';
import { setRoomState, getRoomState, updateRoomMember, removeRoomMember, updateRoomTeams, updateRoomStatus, RoomState } from './utils/room-state.js';
import { createTimeSyncResponse, processTimeSyncRequest } from './utils/time-sync.js';
import { setupRoundOrchestration, cleanupRoundOrchestration } from './ws/rounds.js';
import mediaRoutes from './routes/media.js';
import mediaPlayRoutes from './routes/media.play.js';
import adminRoutes from './routes/admin.js';
import adminImportRoutes from '../routes/admin.import.js';
import featureFlagsRoutes from './routes/feature-flags.js';
import privacyRoutes from './routes/privacy.js';
import mediaLicenseRoutes from './routes/media-licenses.js';
import monitoringRoutes from './routes/monitoring.js';
import packCatalogRoutes from './routes/pack-catalog.js';
import { trackRoomCreated, trackPlayerJoined, trackRoundStarted, trackAnswerSubmitted, trackScoreUpdated } from './utils/analytics.js';
import { startMemoryMonitoring, getMemoryReport } from './utils/memory-monitor.js';
import { initMonitoringMiddleware, trackHttpMetrics } from './middleware/monitoring.js';

// Security middleware imports
import { 
  generalRateLimit, 
  strictRateLimit, 
  mediaUploadRateLimit, 
  roomCreationRateLimit, 
  answerSubmissionRateLimit,
  speedLimiter,
  wsRateLimit,
  wsFloodProtection,
  wsConnectionRateLimit,
  authRateLimit,
  roomJoinRateLimit,
  questionRateLimit,
  floodProtectionRateLimit
} from './middleware/rate-limit.js';
import { 
  cspConfig, 
  securityHeaders, 
  nicknameFilter, 
  antiSpam, 
  validateMediaLicense, 
  mediaCorsConfig,
  noindexAssets
} from './middleware/security.js';
import { privacyLogging } from './middleware/privacy.js';
import { mediaAssetProtection, auditLicenseCompliance } from './middleware/media-protection.js';

const app = express();

// Initialize monitoring middleware
if (redis) {
  initMonitoringMiddleware(prisma, redis);
}

// Sentry middleware must be first
app.use(sentryRequestHandler);
app.use(sentryTracingMiddleware);

// Security middleware
app.use(securityHeaders);
app.use(cspConfig);
app.use(privacyLogging);

// Enhanced CORS configuration
const allowedOrigins = secrets.getSecret('CORS_ORIGIN').split(',').map((value) => value.trim()).filter(Boolean);
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, Postman, etc.)
    if (!origin) return callback(null, true);
    
    // Check if origin is in allowed list
    if (allowedOrigins?.includes(origin)) {
      return callback(null, true);
    }
    
    // In development, allow localhost
    if (process.env.NODE_ENV === 'development' && 
        (origin?.includes('localhost') || origin?.includes('127.0.0.1'))) {
      return callback(null, true);
    }
    
    // Reject origin
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type', 
    'Authorization', 
    'X-Requested-With',
    'X-Forwarded-For',
    'X-Real-IP',
    'User-Agent'
  ],
  exposedHeaders: [
    'X-RateLimit-Limit', 
    'X-RateLimit-Remaining', 
    'X-RateLimit-Reset',
    'X-Content-Type-Options',
    'X-Frame-Options',
    'X-XSS-Protection'
  ],
  maxAge: 86400, // 24 hours
  optionsSuccessStatus: 200
}));

// Rate limiting - apply flood protection first
app.use(floodProtectionRateLimit);
app.use(generalRateLimit);
app.use(speedLimiter);

// Media-specific CORS and cache headers
app.use(mediaCorsConfig);
app.use(noindexAssets);
app.use(mediaAssetProtection);
app.use(auditLicenseCompliance);

app.use(express.json({ limit: '10mb' }));

// Apply monitoring middleware to track HTTP requests
app.use(trackHttpMetrics);

// Подключаем медиа-роуты с rate limiting
app.use('/api/media', mediaRoutes);
app.use('/api/media', mediaPlayRoutes);

// Подключаем админ-роуты с strict rate limiting
app.use('/api/admin', strictRateLimit, adminRoutes);

// Подключаем админ-импорт роуты с strict rate limiting
app.use(adminImportRoutes);

// Подключаем роуты для фича-флагов
app.use('/api/feature-flags', questionRateLimit, featureFlagsRoutes);
app.use('/api/privacy', privacyRoutes);
app.use('/api/media-licenses', mediaLicenseRoutes);
// Initialize monitoring routes
import { initMonitoringRoutes } from './routes/monitoring.js';
if (redis) {
  initMonitoringRoutes(prisma, redis);
}
app.use('/api/monitoring', monitoringRoutes);

// Подключаем роуты для каталога паков
app.use('/api/pack-catalog', strictRateLimit, packCatalogRoutes);

// Health check endpoint
app.get('/api/health', async (req, res) => {
  try {
    const checks = {
      database: false,
      redis: false
    };
    
    // Check database connection if available
    if (prisma) {
      try {
        await prisma.$queryRaw`SELECT 1`;
        checks.database = true;
      } catch (error) {
        console.warn('Database check failed:', error);
      }
    } else {
      checks.database = true; // Database disabled, consider it healthy
    }
    
    // Check Redis connection if available
    if (redis) {
      try {
        await redis.ping();
        checks.redis = true;
      } catch (error) {
        console.warn('Redis check failed:', error);
      }
    } else {
      checks.redis = true; // Redis disabled, consider it healthy
    }
    
    const isHealthy = checks.database && checks.redis;
    
    res.status(isHealthy ? 200 : 503).json({ 
      status: isHealthy ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: process.env.NODE_ENV || 'development',
      checks
    });
  } catch (error) {
    console.error('Health check failed:', error);
    res.status(503).json({ 
      status: 'error',
      timestamp: new Date().toISOString(),
      error: 'Service unavailable'
    });
  }
});

// Time sync endpoint for fast resync before media playback
app.post('/api/time-sync', (req, res) => {
  const response = createTimeSyncResponse();
  res.json(response);
});

// Memory health endpoint
app.get('/api/health/memory', async (req, res) => {
  try {
    const report = await getMemoryReport();
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      memory: report.node,
      cache: report.cache,
      recommendations: report.recommendations
    });
  } catch (error) {
    console.error('Memory health check failed:', error);
    res.status(503).json({
      status: 'error',
      timestamp: new Date().toISOString(),
      error: 'Memory monitoring unavailable'
    });
  }
});

// Test Sentry endpoint - remove in production
app.get('/api/test-sentry', (req, res) => {
  const { captureException, captureMessage, addBreadcrumb, setUserContext, setContext } = require('./config/sentry.js');
  
  try {
    // Test error
    throw new Error('Тестовая ошибка Sentry из бэкенда');
  } catch (error) {
    captureException(error as Error, {
      component: 'TestSentry',
      action: 'testError',
      endpoint: '/api/test-sentry',
      timestamp: new Date().toISOString()
    });
    
    res.status(500).json({ 
      error: 'Test error sent to Sentry',
      message: 'Проверьте Sentry для получения деталей ошибки'
    });
  }
});

app.post('/api/test-sentry', (req, res) => {
  const { captureMessage, addBreadcrumb, setUserContext, setContext } = require('./config/sentry.js');
  
  // Test message
  captureMessage('Тестовое сообщение из бэкенда', 'info', {
    component: 'TestSentry',
    action: 'testMessage',
    endpoint: '/api/test-sentry',
    timestamp: new Date().toISOString()
  });
  
  // Test breadcrumb
  addBreadcrumb('Пользователь отправил POST запрос на /api/test-sentry', 'http', 'info');
  
  // Test context
  setUserContext({
    id: 'test-user-456',
    username: 'testuser-backend',
    email: 'test-backend@example.com'
  });
  
  setContext('test', {
    environment: 'development',
    feature: 'sentry-testing',
    version: '1.0.0',
    endpoint: '/api/test-sentry'
  });
  
  res.json({ 
    message: 'Test message sent to Sentry',
    breadcrumb: 'Breadcrumb added',
    context: 'User and test context set'
  });
});

const port = secrets.getSecret('PORT');

const roomInclude = {
  teams: {
    orderBy: { createdAt: 'asc' as const },
  },
};

type RoomWithTeams = {
  id: string;
  code: string;
  status: RoomStatus;
  locale: Locale;
  teams: Array<{ id: string; name: string; score: number; color: string | null }>;
};

function mapRoom(room: RoomWithTeams) {
  return {
    id: room.id,
    code: room.code,
    status: room.status,
    locale: room.locale,
    teams: room.teams
      .map((team) => ({
        id: team.id,
        name: team.name,
        score: team.score,
        color: team.color ?? undefined,
      }))
      .sort((a, b) => b.score - a.score),
  };
}

async function generateUniqueRoomCode() {
  let attempts = 0;
  while (attempts < 20) {
    const code = generateRoomCode();
    const exists = await prisma.room.findUnique({ where: { code } });
    if (!exists) return code;
    attempts += 1;
  }
  throw new Error('Unable to generate unique room code');
}

class NotFoundError extends Error {}
class BadRequestError extends Error {}

async function processJoin(roomId: string, body: JoinInput) {
  const room = await prisma.room.findUnique({ where: { id: roomId }, include: roomInclude });
  if (!room) {
    throw new NotFoundError('Room not found');
  }

  let teamId = body.teamId ?? null;

  if (body.teamName) {
    const existingTeam = room.teams.find((team) => team.name.toLowerCase() === body.teamName!.toLowerCase());
    if (existingTeam) {
      teamId = existingTeam.id;
    } else {
      const newTeam = await prisma.team.create({
        data: {
          name: body.teamName,
          roomId,
        },
      });
      teamId = newTeam.id;
    }
  }

  if (teamId) {
    const teamExists = room.teams.some((team) => team.id === teamId);
    if (!teamExists) {
      const team = await prisma.team.findFirst({ where: { id: teamId, roomId } });
      if (!team) {
        throw new BadRequestError('Invalid teamId for room');
      }
    }
  }

  const participant = await prisma.participant.create({
    data: {
      name: body.name,
      role: body.role.toUpperCase() as ParticipantRole,
      roomId,
      teamId: teamId ?? undefined,
    },
  });

  const updatedRoom = await prisma.room.findUniqueOrThrow({ where: { id: roomId }, include: roomInclude });

  // Update Redis state
  await updateRoomMember(roomId, {
    id: participant.id,
    name: participant.name,
    role: participant.role.toLowerCase(),
    teamId: participant.teamId ?? undefined,
  });

  // Update teams in Redis
  const teams = updatedRoom.teams.map((team: any) => ({
    id: team.id,
    name: team.name,
    score: team.score,
    color: team.color ?? undefined,
  }));
  await updateRoomTeams(roomId, teams);

  // Track player joined analytics
  const team = updatedRoom.teams.find((t: any) => t.id === teamId);
  trackPlayerJoined({
    room_id: roomId,
    room_code: updatedRoom.code,
    player_name: participant.name,
    role: participant.role.toLowerCase(),
    team_name: team?.name || undefined,
    team_id: teamId || undefined,
    ip_address: 'unknown', // Could be passed from request context
  });

  return {
    membershipId: participant.id,
    me: {
      id: participant.id,
      name: participant.name,
      role: participant.role.toLowerCase(),
      teamId: participant.teamId,
    },
    room: mapRoom(updatedRoom),
  };
}

const blitzLegacySchema = z.object({
  q: z.string(),
  options: z.array(z.union([z.string(), z.number()])).min(2),
  a: z.number().int(),
  explanation: z.string().optional(),
});

const blitzSchema = z.object({
  prompt: z.string(),
  options: z.array(z.union([z.string(), z.number()])).min(2),
  answerIndex: z.number().int(),
  answer: z.string().optional(),
  explanation: z.string().optional(),
});

type NormalizedBlitzQuestion = {
  prompt: string;
  options: string[];
  answerIndex: number;
  answer: string;
  explanation?: string | null;
};

const factMythSchema = z.object({
  statement: z.string(),
  isFact: z.boolean().optional(),
  answer: z.boolean().optional(),
  correct: z.boolean().optional(),
  explanation: z.string().optional(),
  factLabel: z.string().optional(),
  mythLabel: z.string().optional(),
  trueLabel: z.string().optional(),
  falseLabel: z.string().optional(),
});

type NormalizedFactMythQuestion = {
  statement: string;
  isFact: boolean;
  explanation?: string | null;
  factLabel: string;
  mythLabel: string;
};

const timelineItemSchema = z.object({
  id: z.string().optional(),
  label: z.string(),
  year: z.coerce.number(),
  description: z.string().optional(),
});

const timelineSchema = z.object({
  prompt: z.string().optional().default(''),
  items: z.array(timelineItemSchema).min(2),
});

type NormalizedTimelineItem = {
  id: string;
  label: string;
  year: number;
  description?: string | null;
};

type NormalizedTimelineQuestion = {
  prompt: string;
  items: NormalizedTimelineItem[];
};

const clampIndex = (index: number, length: number) => {
  if (!Number.isFinite(index)) return 0;
  if (length <= 0) return 0;
  return Math.min(Math.max(0, Math.trunc(index)), length - 1);
};

function normalizeBlitzQuestion(payload: unknown): NormalizedBlitzQuestion {
  const legacy = blitzLegacySchema.safeParse(payload);
  if (legacy.success) {
    const { q, options, a, explanation } = legacy.data;
    const normalizedOptions = options.map((option) => String(option));
    const answerIndex = clampIndex(a, normalizedOptions.length);
    return {
      prompt: q,
      options: normalizedOptions,
      answerIndex,
      answer: normalizedOptions[answerIndex] ?? '',
      explanation: explanation ?? null,
    };
  }
  const modern = blitzSchema.parse(payload);
  const normalizedOptions = modern.options.map((option) => String(option));
  const answerIndex = clampIndex(modern.answerIndex, normalizedOptions.length);
  return {
    prompt: modern.prompt,
    options: normalizedOptions,
    answerIndex,
    answer: modern.answer ?? normalizedOptions[answerIndex] ?? '',
    explanation: modern.explanation ?? null,
  };
}

function coerceBoolean(value: unknown): boolean | null {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if (['true', 'fact', 'Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†РІР‚С›РЎС›Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р В Р вЂ№Р В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В Р вЂ№Р В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В Р вЂ№Р В Р вЂ Р В РІР‚С™Р РЋРІР‚СњР В Р’В Р вЂ™Р’В Р В Р’В Р В РІР‚в„–Р В Р’В Р В Р вЂ№Р В Р вЂ Р В РІР‚С™Р РЋРІР‚СњР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†РІР‚С›РЎС›Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р В Р вЂ№Р В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР Р†Р вЂљРІР‚СљР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РІР‚вЂњР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†РІР‚С›РЎС›Р В Р’В Р вЂ™Р’В Р В Р’В Р В РІР‚в„–Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р РЋРЎв„ўР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†РІР‚С›РЎС›Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В Р вЂ№Р В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћвЂ“Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р В Р вЂ№Р В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†РІР‚С›РЎС›Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р В Р вЂ№Р В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’ВР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†РІР‚С›РЎС›Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р В Р вЂ№Р В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В Р вЂ№Р В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В Р вЂ№Р В Р вЂ Р В РІР‚С™Р РЋРІР‚СњР В Р’В Р вЂ™Р’В Р В Р’В Р В РІР‚в„–Р В Р’В Р В Р вЂ№Р В Р вЂ Р В РІР‚С™Р РЋРІР‚СњР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†РІР‚С›РЎС›Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р В Р вЂ№Р В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†РІР‚С›РЎС›Р В Р’В Р вЂ™Р’В Р В Р’В Р В РІР‚в„–Р В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†РІР‚С›РЎС›Р В Р’В Р вЂ™Р’В Р В Р’В Р В РІР‚в„–Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†Р вЂљРЎСљР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћвЂ“Р В Р’В Р вЂ™Р’В Р В Р’В Р В РІР‚в„–Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†Р вЂљРЎСљР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В Р вЂ№Р В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В Р вЂ№Р В Р вЂ Р В РІР‚С™Р РЋРІР‚СњР В Р’В Р вЂ™Р’В Р В Р’В Р В РІР‚в„–Р В Р’В Р В Р вЂ№Р В Р вЂ Р В РІР‚С™Р РЋРІР‚СњР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†РІР‚С›РЎС›Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р В Р вЂ№Р В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В°', 'yes', '1'].includes(lower)) return true;
    if (['false', 'myth', 'Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†РІР‚С›РЎС›Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р В Р вЂ№Р В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В Р вЂ№Р В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В Р вЂ№Р В Р вЂ Р В РІР‚С™Р РЋРІР‚СњР В Р’В Р вЂ™Р’В Р В Р’В Р В РІР‚в„–Р В Р’В Р В Р вЂ№Р В Р вЂ Р В РІР‚С™Р РЋРІР‚СњР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†РІР‚С›РЎС›Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р В Р вЂ№Р В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†РІР‚С›РЎС›Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р В Р вЂ№Р В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†РІР‚С›РЎС›Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В Р вЂ№Р В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћвЂ“Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р В Р вЂ№Р В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†РІР‚С›РЎС›Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р В Р вЂ№Р В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В¦Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†РІР‚С›РЎС›Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р В Р вЂ№Р В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В Р вЂ№Р В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В Р вЂ№Р В Р вЂ Р В РІР‚С™Р РЋРІР‚СњР В Р’В Р вЂ™Р’В Р В Р’В Р В РІР‚в„–Р В Р’В Р В Р вЂ№Р В Р вЂ Р В РІР‚С™Р РЋРІР‚СњР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†РІР‚С›РЎС›Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р В Р вЂ№Р В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†РІР‚С›РЎС›Р В Р’В Р вЂ™Р’В Р В Р’В Р В РІР‚в„–Р В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†РІР‚С›РЎС›Р В Р’В Р вЂ™Р’В Р В Р’В Р В РІР‚в„–Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†Р вЂљРЎСљР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћвЂ“Р В Р’В Р вЂ™Р’В Р В Р’В Р В РІР‚в„–Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†Р вЂљРЎСљР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В Р вЂ№Р В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В Р вЂ№Р В Р вЂ Р В РІР‚С™Р РЋРІР‚СњР В Р’В Р вЂ™Р’В Р В Р’В Р В РІР‚в„–Р В Р’В Р В Р вЂ№Р В Р вЂ Р В РІР‚С™Р РЋРІР‚СњР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†РІР‚С›РЎС›Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р В Р вЂ№Р В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’ВµР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†РІР‚С›РЎС›Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р В Р вЂ№Р В Р Р‹Р Р†Р вЂљРЎвЂќР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В Р вЂ№Р В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В Р вЂ№Р В Р вЂ Р В РІР‚С™Р РЋРІР‚СњР В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р РЋРІвЂћСћР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В Р вЂ№Р В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р Р‹Р Р†РІР‚С›РЎС›Р В Р’В Р вЂ™Р’В Р В Р’В Р В РІР‚в„–Р В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р Р‹Р РЋРІР‚С”Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РІР‚вЂњР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В Р вЂ№Р В Р вЂ Р В РІР‚С™Р РЋРІР‚СњР В Р’В Р вЂ™Р’В Р В Р’В Р В РІР‚в„–Р В Р’В Р В Р вЂ№Р В Р вЂ Р В РІР‚С™Р РЋРІР‚СњР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В РІР‚В Р В Р вЂ Р В РІР‚С™Р РЋРІР‚С”Р В Р вЂ Р В РІР‚С™Р Р†Р вЂљРЎС™Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РЎС›Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р В РІР‚В Р В Р’В Р Р†Р вЂљРЎв„ўР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В Р вЂ№Р В Р вЂ Р Р†Р вЂљРЎвЂєР РЋРЎвЂєР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћвЂ“Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В Р вЂ№Р В Р вЂ Р В РІР‚С™Р РЋРЎС™Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћСћР В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р Р†РІР‚С›РІР‚вЂњР В Р’В Р вЂ™Р’В Р В РІР‚в„ўР вЂ™Р’В Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљРІвЂћвЂ“Р В Р’В Р вЂ™Р’В Р В Р’В Р Р†Р вЂљР’В Р В Р’В Р вЂ™Р’В Р В Р вЂ Р В РІР‚С™Р РЋРІвЂћСћР В Р’В Р В Р вЂ№Р В Р вЂ Р В РІР‚С™Р РЋРЎС™', 'no', '0'].includes(lower)) return false;
  }
  return null;
}

function normalizeFactMythQuestion(payload: unknown): NormalizedFactMythQuestion {
  const data = factMythSchema.parse(payload);
  const isFact =
    coerceBoolean(data.isFact) ??
    coerceBoolean(data.answer) ??
    coerceBoolean(data.correct) ??
    true;
  const factLabel = data.factLabel ?? data.trueLabel ?? 'Fact';
  const mythLabel = data.mythLabel ?? data.falseLabel ?? 'Myth';
  return {
    statement: data.statement,
    isFact,
    explanation: data.explanation ?? null,
    factLabel,
    mythLabel,
  };
}

function normalizeTimelineQuestion(payload: unknown): NormalizedTimelineQuestion {
  const data = timelineSchema.parse(payload);
  const items = data.items.map((item) => ({
    id: item.id ?? randomUUID(),
    label: item.label,
    year: Math.trunc(item.year),
    description: item.description ?? null,
  }));
  return {
    prompt: data.prompt ?? '',
    items,
  };
}

type PreparedRoundPayload = {
  storedPayload: Record<string, unknown>;
  clientPayload: Record<string, unknown>;
  durationMs: number;
};

function normalizeQuestionPayload(type: RoundType, payload: unknown) {
  switch (type) {
    case RoundType.BLITZ: {
      const normalized = normalizeBlitzQuestion(payload);
      return {
        prompt: normalized.prompt,
        options: normalized.options,
        answerIndex: normalized.answerIndex,
        answer: normalized.answer,
        explanation: normalized.explanation ?? null,
      };
    }
    case RoundType.FACT_MYTH: {
      const normalized = normalizeFactMythQuestion(payload);
      return {
        statement: normalized.statement,
        isFact: normalized.isFact,
        explanation: normalized.explanation ?? null,
        factLabel: normalized.factLabel,
        mythLabel: normalized.mythLabel,
      };
    }
    case RoundType.TIMELINE: {
      const normalized = normalizeTimelineQuestion(payload);
      return {
        prompt: normalized.prompt,
        items: normalized.items,
      };
    }
    default:
      return payload;
  }
}

export function prepareRoundPayload(params: {
  type: RoundType;
  durationMs: number;
  question?: { id: string; locale: Locale; category: string; payload: Record<string, unknown> } | null;
  overrides?: Record<string, unknown>;
}): PreparedRoundPayload {
  const { type, durationMs, question, overrides } = params;
  const basePayload = (question?.payload ?? overrides ?? {}) as Record<string, unknown>;
  switch (type) {
    case RoundType.BLITZ: {
      const normalized = normalizeBlitzQuestion(basePayload);
      const storedPayload = {
        questionId: question?.id ?? null,
        locale: question?.locale ?? null,
        category: question?.category ?? null,
        durationMs,
        prompt: normalized.prompt,
        options: normalized.options,
        answerIndex: normalized.answerIndex,
        answer: normalized.answer,
        explanation: normalized.explanation ?? null,
      };
      const clientPayload = {
        prompt: normalized.prompt,
        options: normalized.options,
        totalMs: durationMs,
      };
      return { storedPayload, clientPayload, durationMs };
    }
    case RoundType.FACT_MYTH: {
      const normalized = normalizeFactMythQuestion(basePayload);
      const storedPayload = {
        questionId: question?.id ?? null,
        locale: question?.locale ?? null,
        category: question?.category ?? null,
        durationMs,
        statement: normalized.statement,
        isFact: normalized.isFact,
        explanation: normalized.explanation ?? null,
        factLabel: normalized.factLabel,
        mythLabel: normalized.mythLabel,
      };
      const clientPayload = {
        statement: normalized.statement,
        factLabel: normalized.factLabel,
        mythLabel: normalized.mythLabel,
        totalMs: durationMs,
      };
      return { storedPayload, clientPayload, durationMs };
    }
    case RoundType.TIMELINE: {
      const normalized = normalizeTimelineQuestion(basePayload);
      const storedPayload = {
        questionId: question?.id ?? null,
        locale: question?.locale ?? null,
        category: question?.category ?? null,
        durationMs,
        prompt: normalized.prompt,
        items: normalized.items,
      };
      const clientPayload = {
        prompt: normalized.prompt,
        items: normalized.items.map((item) => ({
          id: item.id,
          label: item.label,
          description: item.description ?? undefined,
        })),
        totalMs: durationMs,
      };
      return { storedPayload, clientPayload, durationMs };
    }
    case RoundType.ODD_ONE_OUT: {
      const storedPayload = {
        ...basePayload,
        questionId: question?.id ?? null,
        locale: question?.locale ?? null,
        category: question?.category ?? null,
        durationMs,
      };
      const clientPayload = {
        prompt: basePayload.prompt ?? 'Найдите лишнее слово:',
        items: basePayload.items ?? [],
        totalMs: durationMs,
      };
      return { storedPayload, clientPayload, durationMs };
    }
    default: {
      const storedPayload = {
        ...basePayload,
        questionId: question?.id ?? null,
        locale: question?.locale ?? null,
        category: question?.category ?? null,
        durationMs,
      };
      const clientPayload = {
        ...(overrides ?? basePayload),
        totalMs: durationMs,
      };
      return { storedPayload, clientPayload, durationMs };
    }
  }
}

function buildRoundResultDetails(type: RoundType, payload: Record<string, unknown> | null) {
  const data = payload ?? {};
  switch (type) {
    case RoundType.BLITZ: {
      const normalized = normalizeBlitzQuestion(data);
      return {
        prompt: normalized.prompt,
        answer: normalized.answer,
        answerIndex: normalized.answerIndex,
        explanation: normalized.explanation ?? null,
        options: normalized.options,
      };
    }
    case RoundType.FACT_MYTH: {
      const normalized = normalizeFactMythQuestion(data);
      return {
        statement: normalized.statement,
        isFact: normalized.isFact,
        explanation: normalized.explanation ?? null,
        factLabel: normalized.factLabel,
        mythLabel: normalized.mythLabel,
      };
    }
    case RoundType.TIMELINE: {
      const normalized = normalizeTimelineQuestion(data);
      const ordered = [...normalized.items].sort((a, b) => a.year - b.year);
      return {
        prompt: normalized.prompt,
        ordered: ordered.map((item) => ({
          id: item.id,
          label: item.label,
          year: item.year,
          description: item.description ?? null,
        })),
      };
    }
    case RoundType.ODD_ONE_OUT: {
      return {
        prompt: data.prompt ?? 'Найдите лишнее слово:',
        items: data.items ?? [],
        oddIndex: data.oddIndex ?? 0,
        explanation: data.explanation ?? null,
      };
    }
    default:
      return undefined;
  }
}

const roundTimers = new Map<string, NodeJS.Timeout>();
let io: Server;

// Helper functions for anti-spam (moved from middleware for WebSocket use)
const extractTextFields = (obj: any, fields: string[] = []): string[] => {
  if (typeof obj === 'string') {
    fields.push(obj);
  } else if (typeof obj === 'object' && obj !== null) {
    for (const value of Object.values(obj)) {
      extractTextFields(value, fields);
    }
  }
  return fields;
};

const isSpamText = (text: string): boolean => {
  if (!text || typeof text !== 'string') return false;
  
  const lowerText = text.toLowerCase();
  
  // Check for excessive repetition
  const words = lowerText.split(/\s+/);
  const wordCounts: Record<string, number> = {};
  
  for (const word of words) {
    if (word.length > 3) {
      wordCounts[word] = (wordCounts[word] || 0) + 1;
    }
  }
  
  // If any word appears more than 3 times, it might be spam
  for (const count of Object.values(wordCounts)) {
    if (count > 3) return true;
  }
  
  // Check for excessive special characters
  const specialCharRatio = (text.match(/[^a-zA-Z0-9\s]/g) || []).length / text.length;
  if (specialCharRatio > 0.5) return true;
  
  // Check for common spam patterns
  const spamPatterns = [
    /(.)\1{4,}/, // Repeated characters
    /(.)\1{2,}\s*(.)\2{2,}\s*(.)\3{2,}/, // Repeated word patterns
    /https?:\/\/[^\s]+/g, // URLs (might be spam in answers)
    /\b(click|here|now|free|win|prize|money|earn|make|dollars?)\b/gi, // Common spam words
  ];
  
  for (const pattern of spamPatterns) {
    if (pattern.test(text)) return true;
  }
  
  return false;
};

async function broadcastRoomState(roomId: string) {
  const room = await prisma.room.findUnique({ where: { id: roomId }, include: roomInclude });
  if (!room) return;
  io.to(roomId).emit('room:update', mapRoom(room as RoomWithTeams));
}

async function finishRound(roundId: string) {
  const existing = await prisma.round.findUnique({
    where: { id: roundId },
    include: {
      match: {
        include: {
          room: { include: roomInclude },
        },
      },
    },
  });
  if (!existing) return null;
  if (existing.endedAt) {
    return existing;
  }

  const round = await prisma.round.update({ where: { id: roundId }, data: { endedAt: new Date() } });
  if (redis) {
    await redis.del(`round:${roundId}:endAt`);
  }

  const scoreboard = await prisma.team.findMany({
    where: { roomId: existing.match.roomId },
    orderBy: { score: 'desc' },
    select: { id: true, name: true, score: true, color: true },
  });

  const details = buildRoundResultDetails(existing.type, existing.payload as Record<string, unknown> | null);

  io.to(existing.match.roomId).emit('round:result', {
    roundId: round.id,
    matchId: round.matchId,
    teams: scoreboard,
    details,
  });

  io.to(existing.match.roomId).emit('match:event', {
    type: 'round_finished',
    roundId: round.id,
    roundType: existing.type,
    at: Date.now(),
  });

  roundTimers.delete(roundId);
  await broadcastRoomState(existing.match.roomId);
  return round;
}

function scheduleRoundTimer(roundId: string, endAt: number) {
  const delay = Math.max(0, endAt - Date.now());
  if (roundTimers.has(roundId)) {
    clearTimeout(roundTimers.get(roundId)!);
  }
  const timeout = setTimeout(() => {
    finishRound(roundId).catch((error) => console.error('finishRound error', error));
  }, delay + 100);
  roundTimers.set(roundId, timeout);
}

async function startRoundInternal(params: {
  roomId: string;
  type: RoundType;
  durationMs: number;
  questionId?: string;
  overrides?: Record<string, unknown>;
}) {
  const { roomId, type, durationMs, questionId, overrides } = params;

  const match =
    (await prisma.match.findFirst({
      where: { roomId, finishedAt: null },
      orderBy: { startedAt: 'desc' },
    })) ?? (await prisma.match.create({ data: { roomId } }));

  let question: { id: string; locale: Locale; category: string; payload: Record<string, unknown> } | null = null;
  if (questionId) {
    const fetched = await prisma.question.findUnique({ where: { id: questionId } });
    if (!fetched) throw new Error('question_not_found');
    if (fetched.type !== type) throw new Error('question_type_mismatch');
    question = {
      id: fetched.id,
      locale: fetched.locale,
      category: fetched.category,
      payload: fetched.payload as Record<string, unknown>,
    };
  }

  const prepared = prepareRoundPayload({ type, durationMs, question, overrides });

  const createdRound = await prisma.round.create({
    data: {
      matchId: match.id,
      type,
      payload: prepared.storedPayload as Prisma.InputJsonValue,
      startedAt: new Date(),
    },
  });

  await prisma.room.update({ where: { id: roomId }, data: { status: RoomStatus.PLAYING } });

  const endAt = Date.now() + prepared.durationMs;
  if (redis) {
    await redis.set(`round:${createdRound.id}:endAt`, endAt.toString(), 'PX', prepared.durationMs + 30000);
  }
  scheduleRoundTimer(createdRound.id, endAt);

  io.to(roomId).emit('round:start', {
    roundId: createdRound.id,
    matchId: match.id,
    type,
    payload: prepared.clientPayload,
    endAtMs: endAt,
    totalMs: prepared.durationMs,
  });

  io.to(roomId).emit('match:event', {
    type: 'round_started',
    roundId: createdRound.id,
    roundType: type,
    at: Date.now(),
  });

  await broadcastRoomState(roomId);

  return { roundId: createdRound.id, matchId: match.id, endAtMs: endAt };
}

async function submitAnswerInternal(params: {
  roomId: string;
  roundId: string;
  teamId: string;
  submission: Record<string, unknown>;
  address?: string | null;
}) {
  const { roomId, roundId, teamId, submission, address } = params;

  if (address && redis) {
    const key = `rate:answer:${roomId}:${address}`;
    const count = await redis.incr(key);
    if (count === 1) {
      await redis.expire(key, 1);
    }
    if (count > 5) {
      throw new Error('rate_limited');
    }
  }

  const round = await prisma.round.findUnique({ where: { id: roundId } });
  if (!round) throw new Error('round_not_found');
  if (round.endedAt) throw new Error('round_finished');

  const team = await prisma.team.findFirst({ where: { id: teamId, roomId } });
  if (!team) throw new Error('team_not_found');

  // Validate final round submissions
  if (round.type === 'FINAL') {
    try {
      const validatedSubmission = finalSubmissionSchema.parse(submission);
      const wager = validatedSubmission.wager;
      
      // Validate wager amount (10-50% of current score)
      const minWager = Math.max(1, Math.round(team.score * 0.1));
      const maxWager = Math.round(team.score * 0.5);
      
      if (wager < minWager) {
        throw new Error(`Минимальная ставка: ${minWager} очков`);
      }
      if (wager > maxWager) {
        throw new Error(`Максимальная ставка: ${maxWager} очков`);
      }
      if (wager > team.score) {
        throw new Error(`Недостаточно очков. Доступно: ${team.score}`);
      }
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new Error('Неверный формат ставки');
      }
      throw error;
    }
  }

  const roundEnd = redis ? await redis.get(`round:${round.id}:endAt`) : null;
  const endAtMs = roundEnd ? Number(roundEnd) : undefined;
  if (endAtMs && endAtMs < Date.now()) {
    await finishRound(round.id);
    throw new Error('round_finished');
  }

  const storedPayload = round.payload as Record<string, unknown> | null;
  const totalMs = Number((storedPayload as any)?.durationMs ?? 0);
  const elapsedMs = totalMs > 0 && endAtMs ? Math.max(0, totalMs - Math.max(0, endAtMs - Date.now())) : 0;

  const result = scoreAnswer(round.type, storedPayload, submission, {
    elapsedMs,
    totalMs,
  });

  await prisma.submission.create({
    data: {
      matchId: round.matchId,
      roundId: round.id,
      teamId: team.id,
      payload: submission as Prisma.InputJsonValue,
      correct: result.correct,
      scoreDelta: result.scoreDelta,
    },
  });

  if (result.scoreDelta !== 0) {
    await prisma.team.update({
      where: { id: team.id },
      data: { score: { increment: result.scoreDelta } },
    });
  }

  await broadcastRoomState(roomId);
  io.to(roomId).emit('match:score', {
    teamId: team.id,
    scoreDelta: result.scoreDelta,
  });
  io.to(roomId).emit('match:event', {
    type: 'submission',
    roundId: round.id,
    teamId: team.id,
    teamName: team.name,
    correct: result.correct,
    scoreDelta: result.scoreDelta,
    at: Date.now(),
  });

  return result;
}

const roundStartSchema = z.object({
  roomId: z.string().min(1),
  round: z
    .object({
      type: z.nativeEnum(RoundType),
      durationMs: z.number().int().positive().max(5 * 60 * 1000).default(60000),
      questionId: z.string().min(1).optional(),
      payload: z.record(z.string(), z.unknown()).optional(),
    })
    .refine((value) => Boolean(value.questionId) || Boolean(value.payload), {
      message: 'questionId or payload is required',
      path: ['questionId'],
    }),
});

const answerSubmitSchema = z.object({
  roomId: z.string().min(1),
  roundId: z.string().min(1),
  teamId: z.string().min(1),
  submission: z.record(z.string(), z.unknown()),
});


app.post('/api/rooms', roomCreationRateLimit, async (req, res, next) => {
  try {
    const { locale } = createRoomSchema.parse(req.body);
    const code = await generateUniqueRoomCode();
    const room = await prisma.room.create({ 
      data: { 
        code, 
        status: RoomStatus.LOBBY,
        locale: locale ?? Locale.ru
      } 
    });

    // Initialize Redis state
    const roomState: RoomState = {
      id: room.id,
      code: room.code,
      status: room.status,
      locale: room.locale,
      members: [],
      teams: [],
      lastUpdated: Date.now()
    };
    await setRoomState(room.id, roomState);

    // Track room creation analytics
    trackRoomCreated({
      room_id: room.id,
      room_code: room.code,
      locale: room.locale,
      host_name: 'unknown', // Will be updated when host joins
      team_name: undefined,
      ip_address: req.ip,
    });

    res.json({ id: room.id, code: room.code, locale: room.locale });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Invalid payload', details: error.issues });
      return;
    }
    next(error);
  }
});

app.post('/api/rooms/:roomId/join', roomJoinRateLimit, nicknameFilter, async (req, res, next) => {
  try {
    const { roomId } = req.params;
    const body = joinSchema.parse(req.body);
    const result = await processJoin(roomId, body);
    res.json(result);
  } catch (error) {
    if (error instanceof NotFoundError) {
      res.status(404).json({ error: error.message });
      return;
    }
    if (error instanceof BadRequestError) {
      res.status(400).json({ error: error.message });
      return;
    }
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Invalid payload', details: error.issues });
      return;
    }
    next(error);
  }
});

app.post('/api/rooms/code/:code/join', roomJoinRateLimit, nicknameFilter, async (req, res, next) => {
  try {
    const code = req.params.code.trim().toUpperCase();
    const room = await prisma.room.findUnique({ where: { code } });
    if (!room) {
      throw new NotFoundError('Room not found');
    }
    const body = joinSchema.parse(req.body);
    const result = await processJoin(room.id, body);
    res.json(result);
  } catch (error) {
    if (error instanceof NotFoundError) {
      res.status(404).json({ error: error.message });
      return;
    }
    if (error instanceof BadRequestError) {
      res.status(400).json({ error: error.message });
      return;
    }
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Invalid payload', details: error.issues });
      return;
    }
    next(error);
  }
});

app.get('/api/rooms/:roomId', async (req, res, next) => {
  try {
    const { roomId } = req.params;
    const room = await prisma.room.findUnique({ where: { id: roomId }, include: roomInclude });
    if (!room) {
      throw new NotFoundError('Room not found');
    }
    res.json(mapRoom(room as RoomWithTeams));
  } catch (error) {
    if (error instanceof NotFoundError) {
      res.status(404).json({ error: error.message });
      return;
    }
    next(error);
  }
});

app.get('/api/rooms/code/:code', async (req, res, next) => {
  try {
    const code = req.params.code.trim().toUpperCase();
    const room = await prisma.room.findUnique({ where: { code }, include: roomInclude });
    if (!room) {
      throw new NotFoundError('Room not found');
    }
    res.json(mapRoom(room as RoomWithTeams));
  } catch (error) {
    if (error instanceof NotFoundError) {
      res.status(404).json({ error: error.message });
      return;
    }
    next(error);
  }
});

app.get('/api/questions', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filters = questionQuerySchema.parse(req.query);
    
    // Create cache key based on filters
    const cacheKey = `questions:${JSON.stringify(filters)}`;
    
    // Try to get from Redis cache first
    if (redis) {
      try {
        const cached = await redis.get(cacheKey);
        if (cached) {
          console.log('📦 Cache hit for questions:', cacheKey);
          res.json(JSON.parse(cached));
          return;
        }
      } catch (redisError) {
        console.warn('Redis cache error, falling back to database:', redisError);
      }
    }
    
    // Cache miss, fetch from database
    console.log('🔍 Cache miss for questions, fetching from database:', cacheKey);
    
    let questions: any[] = [];
    
    // If packId is provided, filter questions by pack
    if (filters.packId) {
      // First try to find questions directly linked to the pack
      questions = await prisma.question.findMany({
        where: {
          packId: filters.packId,
          ...(filters.type ? { type: filters.type } : {}),
          ...(filters.locale ? { locale: filters.locale } : {}),
          ...(filters.category
            ? {
                category: {
                  equals: filters.category,
                  mode: 'insensitive',
                },
              }
            : {}),
        },
        orderBy: { createdAt: 'desc' },
      });
      
      // If no questions found in Question table, check if questions are stored as JSON in Pack
      if (questions.length === 0) {
        const pack = await prisma.pack.findUnique({
          where: { id: filters.packId },
        });
        
        if (pack && pack.rounds) {
          // Parse the JSON rounds and filter questions
          const rounds = Array.isArray(pack.rounds) ? pack.rounds : [];
          const allQuestions = rounds.flatMap((round: any) => 
            round.questions || round.payload?.questions || []
          );
          
          // Apply filters to JSON questions
          questions = allQuestions.filter((question: any) => {
            if (filters.type && question.type !== filters.type) return false;
            if (filters.locale && question.locale !== filters.locale) return false;
            if (filters.category && 
                question.category && 
                !question.category.toLowerCase().includes(filters.category.toLowerCase())) {
              return false;
            }
            return true;
          });
        }
      }
    } else {
      // No packId provided, get all questions with filters
      questions = await prisma.question.findMany({
        where: {
          ...(filters.type ? { type: filters.type } : {}),
          ...(filters.locale ? { locale: filters.locale } : {}),
          ...(filters.category
            ? {
                category: {
                  equals: filters.category,
                  mode: 'insensitive',
                },
              }
            : {}),
        },
        orderBy: { createdAt: 'desc' },
      });
    }
    
    // Cache the result for 5 minutes (300 seconds)
    if (redis) {
      try {
        await redis.setex(cacheKey, 300, JSON.stringify(questions));
        console.log('💾 Cached questions result:', cacheKey);
      } catch (redisError) {
        console.warn('Failed to cache questions result:', redisError);
      }
    }
    
    res.json(questions);
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Invalid query', details: error.issues });
      return;
    }
    next(error);
  }
});

// Pack management routes
app.get('/api/admin/packs/:id', strictRateLimit, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    
    const pack = await prisma.pack.findUnique({
      where: { id },
    });
    
    if (!pack) {
      return res.status(404).json({ error: 'Pack not found' });
    }
    
    res.json(pack);
  } catch (error) {
    next(error);
  }
});

app.put('/api/admin/packs/:id', strictRateLimit, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const packData = req.body;
    
    // Validate pack structure
    if (!packData.rounds || !Array.isArray(packData.rounds)) {
      return res.status(400).json({ error: 'Invalid pack structure: rounds array required' });
    }
    
    // Validate each question in rounds
    for (const round of packData.rounds) {
      if (!round.questions || !Array.isArray(round.questions)) {
        return res.status(400).json({ error: 'Invalid round structure: questions array required' });
      }
      
      for (const question of round.questions) {
        if (!question.id || !question.type || !question.payload) {
          return res.status(400).json({ error: 'Invalid question structure: id, type, and payload required' });
        }
      }
    }
    
    // Update the pack
    const updatedPack = await prisma.pack.upsert({
      where: { id },
      update: {
        titleRu: packData.title?.ru || packData.titleRu,
        titleEn: packData.title?.en || packData.titleEn,
        rounds: packData,
        locale: packData.locale || 'mixed',
        categories: packData.category || '',
        status: packData.status || 'draft'
      },
      create: {
        id,
        titleRu: packData.title?.ru || packData.titleRu || 'Untitled Pack',
        titleEn: packData.title?.en || packData.titleEn || 'Untitled Pack',
        rounds: packData,
        locale: packData.locale || 'mixed',
        categories: packData.category || '',
        status: 'draft'
      }
    });
    
    // Clear cache for this pack
    if (redis) {
      try {
        const cachePattern = `questions:*"packId":"${id}"*`;
        const keys = await redis.keys(cachePattern);
        if (keys.length > 0) {
          await redis.del(...keys);
          console.log(`🗑️ Cleared ${keys.length} cache entries for pack ${id}`);
        }
      } catch (redisError) {
        console.warn('Failed to clear cache after pack update:', redisError);
      }
    }
    
    res.json(updatedPack);
  } catch (error) {
    next(error);
  }
});

app.post('/api/admin/packs/:id/status', strictRateLimit, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    
    if (!['draft', 'approved', 'archived'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    
    const updatedPack = await prisma.pack.update({
      where: { id },
      data: { status }
    });
    
    res.json(updatedPack);
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Pack not found' });
    }
    next(error);
  }
});

app.get('/api/admin/packs/:id/export', strictRateLimit, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    
    const pack = await prisma.pack.findUnique({
      where: { id },
    });
    
    if (!pack) {
      return res.status(404).json({ error: 'Pack not found' });
    }
    
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${id}.json"`);
    res.json(pack.rounds);
  } catch (error) {
    next(error);
  }
});

// Media binding API endpoint
app.get('/api/admin/questions/media-binding', strictRateLimit, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { type, packId, limit = 50, offset = 0 } = req.query;
    
    // Build where clause
    const where: any = {};
    if (type) where.type = type;
    if (packId) where.packId = packId;
    
    // Get questions that can have media (MELODY and SCENE)
    where.type = { in: ['MELODY', 'SCENE'] };
    
    const questions = await prisma.question.findMany({
      where,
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
    
    const total = await prisma.question.count({ where });
    
    res.json({
      questions,
      total,
      hasMore: Number(offset) + questions.length < total
    });
  } catch (error) {
    next(error);
  }
});


// Sentry error handler must be before other error handlers
app.use((error: unknown, req: Request, res: Response, next: NextFunction) => {
  if (process.env.SENTRY_DSN) {
    const { captureException } = require('./config/sentry.js');
    captureException(error);
  }
  next(error);
});

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(error);
  res.status(500).json({ error: 'Internal Server Error' });
});

const httpServer = createServer(app);
io = new Server(httpServer, {
  cors: allowedOrigins?.length ? { origin: allowedOrigins } : { origin: '*' },
});

// Setup round orchestration
setupRoundOrchestration(io);

io.on('connection', async (socket) => {
  console.log('socket connected', socket.id);
  
  // Log all incoming events
  socket.onAny((eventName, ...args) => {
    console.log('📨 Server received event:', eventName, args);
  });
  
  // Apply connection rate limiting
  try {
    const clientIP = socket.handshake.address;
    await wsConnectionRateLimit(clientIP);
  } catch (error) {
    console.log('WebSocket connection rate limited:', socket.id);
    socket.emit('error', { message: 'Connection rate limited. Please try again later.' });
    socket.disconnect(true);
    return;
  }

  const pingInterval = setInterval(() => {
    const timeEvent = {
      type: 'meta:time' as const,
      timestamp: Date.now(),
      eventId: `meta_time_${Date.now()}`,
      roomId: 'global',
      data: { serverTime: Date.now() }
    };
    console.log('⏰ Broadcasting meta:time:', timeEvent);
    socket.emit('meta:time', timeEvent);
  }, 2000);

  socket.on('disconnect', async () => {
    clearInterval(pingInterval);
    if (socket.data.participantId && socket.data.roomId) {
      await prisma.participant.updateMany({
        where: { id: socket.data.participantId },
        data: { socketId: null },
      });

      // Update Redis state to remove socket connection
      await updateRoomMember(socket.data.roomId, {
        id: socket.data.participantId,
        name: '', // Will be updated from DB if needed
        role: '',
        teamId: undefined,
        socketId: undefined,
      });

      // Broadcast updated room state
      await broadcastRoomState(socket.data.roomId);
    }
  });

  socket.on('room:join', async (payload: { roomId?: string; participantId?: string }, ack?: (res: any) => void) => {
    console.log('room:join received:', { socketId: socket.id, payload });
    
    // Apply WebSocket rate limiting
    try {
      await wsRateLimit(socket.id, payload.roomId || 'unknown', 'room_join');
      await wsFloodProtection(socket.id, payload.roomId || 'unknown');
    } catch (error) {
      console.log('WebSocket rate limited for room:join:', socket.id);
      ack?.({ ok: false, error: 'Rate limited. Please slow down.' });
      return;
    }
    try {
      if (!payload?.roomId || !payload?.participantId) {
        console.log('Invalid payload:', payload);
        throw new Error('invalid_payload');
      }
      console.log('Looking for participant:', payload.participantId);
      const participant = await prisma.participant.findUnique({ where: { id: payload.participantId } });
      console.log('Participant found:', participant);
      if (!participant || participant.roomId !== payload.roomId) {
        console.log('Participant not found or wrong room:', { participant, expectedRoomId: payload.roomId });
        throw new Error('forbidden');
      }
      socket.join(payload.roomId);
      socket.data.participantId = payload.participantId;
      socket.data.roomId = payload.roomId;
      await prisma.participant.update({
        where: { id: payload.participantId },
        data: { socketId: socket.id },
      });

      // Update Redis state with socket connection
      await updateRoomMember(payload.roomId, {
        id: participant.id,
        name: participant.name,
        role: participant.role.toLowerCase(),
        teamId: participant.teamId ?? undefined,
        socketId: socket.id,
      });

      // Broadcast room state to all participants
      await broadcastRoomState(payload.roomId);

      console.log('room:join successful for:', payload.participantId);
      ack?.({ ok: true });
    } catch (error) {
      console.error('room:join error', error);
      ack?.({ ok: false, error: 'join_failed' });
    }
  });

  socket.on('room:recover', async (payload: { roomCode?: string; membershipId?: string; participantId?: string }, ack?: (res: any) => void) => {
    try {
      if (!payload?.roomCode || !payload?.membershipId || !payload?.participantId) {
        throw new Error('invalid_payload');
      }

      // Find participant by membership ID and verify room code
      const participant = await prisma.participant.findFirst({
        where: { 
          id: payload.participantId,
          room: { code: payload.roomCode }
        },
        include: { room: true }
      });

      if (!participant) {
        throw new Error('participant_not_found');
      }

      // Verify membership ID matches
      if (participant.id !== payload.membershipId) {
        throw new Error('invalid_membership');
      }

      // Join socket to room
      socket.join(participant.roomId);
      socket.data.participantId = participant.id;
      socket.data.roomId = participant.roomId;

      // Update participant's socket ID
      await prisma.participant.update({
        where: { id: participant.id },
        data: { socketId: socket.id },
      });

      // Update Redis state with socket connection
      await updateRoomMember(participant.roomId, {
        id: participant.id,
        name: participant.name,
        role: participant.role.toLowerCase(),
        teamId: participant.teamId ?? undefined,
        socketId: socket.id,
      });

      // Send current room state to the reconnected client
      const room = await prisma.room.findUnique({ 
        where: { id: participant.roomId }, 
        include: roomInclude 
      });
      
      if (room) {
        socket.emit('room:update', mapRoom(room as RoomWithTeams));
      }

      // Send current round state if there's an active round
      const activeRound = await prisma.round.findFirst({
        where: { 
          match: { roomId: participant.roomId },
          endedAt: null 
        },
        include: { match: true },
        orderBy: { startedAt: 'desc' }
      });

      if (activeRound) {
        // Send round start event to recover round state
        const roundPayload = activeRound.payload as Record<string, unknown> | null;
        const durationMs = Number(roundPayload?.durationMs ?? 60000);
        const endAtMs = activeRound.startedAt.getTime() + durationMs;
        
        socket.emit('round:start', {
          roundId: activeRound.id,
          matchId: activeRound.matchId,
          type: activeRound.type,
          payload: roundPayload,
          endAtMs,
          totalMs: durationMs,
        });
      }

      // Send current scoreboard
      const teams = await prisma.team.findMany({
        where: { roomId: participant.roomId },
        orderBy: { score: 'desc' },
        select: { id: true, name: true, score: true, color: true },
      });

      teams.forEach((team: any) => {
        socket.emit('match:score', {
          teamId: team.id,
          scoreDelta: 0, // No delta, just current score
        });
      });

      ack?.({ ok: true });
    } catch (error) {
      console.error('room:recover error', error);
      ack?.({ ok: false, error: 'recovery_failed' });
    }
  });

  socket.on('round:start', async (raw, ack?: (res: any) => void) => {
    try {
      const input = roundStartSchema.parse(raw);
      if (!socket.data.participantId) throw new Error('unauthorized');
      const participant = await prisma.participant.findUnique({ where: { id: socket.data.participantId } });
      if (!participant || participant.role !== ParticipantRole.HOST || participant.roomId !== input.roomId) {
        throw new Error('forbidden');
      }

      const result = await startRoundInternal({
        roomId: input.roomId,
        type: input.round.type,
        durationMs: input.round.durationMs,
        questionId: input.round.questionId,
        overrides: input.round.payload,
      });

      ack?.({ ok: true, roundId: result.roundId, matchId: result.matchId, endAtMs: result.endAtMs });
    } catch (error) {
      console.error('round:start error', error);
      ack?.({ ok: false, error: 'round_start_failed' });
    }
  });

  socket.on('round:finish', async (roundId: string, ack?: (res: any) => void) => {
    try {
      if (!roundId) throw new Error('roundId required');
      const round = await finishRound(roundId);
      ack?.({ ok: true, roundId: round?.id });
    } catch (error) {
      console.error('round:finish error', error);
      ack?.({ ok: false, error: 'round_finish_failed' });
    }
  });

  socket.on('answer:submit', async (raw, ack?: (res: any) => void) => {
    try {
      const input = answerSubmitSchema.parse(raw);
      
      // Apply rate limiting
      await wsRateLimit(socket.id, input.roomId, 'answer_submit');
      
      // Apply anti-spam protection
      const { submission } = input;
      if (submission && typeof submission === 'object') {
        const textFields = extractTextFields(submission);
        for (const text of textFields) {
          if (isSpamText(text)) {
            ack?.({ ok: false, error: 'spam_detected' });
            return;
          }
        }
      }
      
      const result = await submitAnswerInternal({
        roomId: input.roomId,
        roundId: input.roundId,
        teamId: input.teamId,
        submission: input.submission,
        address: socket.handshake.address,
      });
      ack?.({ ok: true, correct: result.correct, scoreDelta: result.scoreDelta });
    } catch (error) {
      console.error('answer:submit error', error);
      if (error instanceof z.ZodError) {
        ack?.({ ok: false, error: 'invalid_submission', details: error.issues });
      } else if (error instanceof Error && error.message === 'rate_limited') {
        ack?.({ ok: false, error: 'rate_limited' });
      } else if (error instanceof Error) {
        ack?.({ ok: false, error: error.message });
      } else {
        ack?.({ ok: false, error: 'submission_failed' });
      }
    }
  });

  socket.on('media:prefetch', (payload) => {
    if (!socket.data.roomId) return;
    io.to(socket.data.roomId).emit('media:prefetch', payload);
  });

  socket.on('media:play', async (payload) => {
    if (!socket.data.roomId) return;
    
    // Если в payload есть URL медиа, генерируем подписанный URL
    if (payload?.url) {
      try {
        const { mediaService } = await import('./media/index.js');
        const key = mediaService.extractS3Key(payload.url);
        const signedUrl = await mediaService.getMediaPlaySignedUrl(key);
        
        // Track media play analytics
        const room = await prisma.room.findUnique({
          where: { id: socket.data.roomId },
          include: { participants: true }
        });
        
        if (room) {
          // trackMediaPlay function will be implemented later
          console.log('Media play:', {
            room_id: socket.data.roomId,
            room_code: room.code,
            clip_id: key,
            media_type: payload.type || 'unknown',
            duration_ms: payload.duration,
            synchronized: true,
            server_time_ms: Date.now(),
            participants_count: room.participants.length,
          });
        }
        
        // Track media sync performance for monitoring
        if (payload.serverTimeMs) {
          const syncAccuracy = Math.abs(Date.now() - payload.serverTimeMs);
          const { trackMediaSync } = await import('./middleware/monitoring.js');
          trackMediaSync(socket.data.roomId, payload.roundType || 'unknown', syncAccuracy);
        }
        
        // Отправляем обновленный payload с подписанным URL
        io.to(socket.data.roomId).emit('media:play', {
          ...payload,
          url: signedUrl,
          signedUrl: true,
          expiresIn: 120, // 2 минуты
        });
      } catch (error) {
        console.error('Error generating signed URL for media:play:', error);
        // Отправляем оригинальный payload в случае ошибки
        io.to(socket.data.roomId).emit('media:play', payload);
      }
    } else {
      io.to(socket.data.roomId).emit('media:play', payload);
    }
  });

  socket.on('media:stop', async (payload) => {
    if (!socket.data.roomId) return;
    
    // Если в payload есть URL медиа, генерируем URL с истекшим TTL
    if (payload?.url) {
      try {
        const { mediaService } = await import('./media/index.js');
        const key = mediaService.extractS3Key(payload.url);
        const expiredUrl = await mediaService.getMediaStopSignedUrl(key);
        
        // Отправляем обновленный payload с истекшим URL
        io.to(socket.data.roomId).emit('media:stop', {
          ...payload,
          url: expiredUrl,
          signedUrl: true,
          expiresIn: 0, // 0 секунд - URL истек
        });
      } catch (error) {
        console.error('Error generating expired URL for media:stop:', error);
        // Отправляем оригинальный payload в случае ошибки
        io.to(socket.data.roomId).emit('media:stop', payload);
      }
    } else {
      io.to(socket.data.roomId).emit('media:stop', payload);
    }
  });

  socket.on('media:desync', async (payload: { 
    clipId: string; 
    mediaType: string; 
    driftMs: number; 
    syncLatencyMs: number;
    clientTime: number;
  }) => {
    if (!socket.data.roomId) return;
    
    // Track media desync analytics
    const room = await prisma.room.findUnique({
      where: { id: socket.data.roomId },
      include: { participants: true }
    });
    
    if (room) {
      // trackMediaDesync function will be implemented later
      console.log('Media desync:', {
        room_id: socket.data.roomId,
        room_code: room.code,
        clip_id: payload.clipId,
        media_type: payload.mediaType,
        drift_ms: payload.driftMs,
        sync_latency_ms: payload.syncLatencyMs,
        participants_count: room.participants.length,
      });
    }
  });

  socket.on('time:ping', (payload: { clientTime: number; rtt?: number }, ack?: (res: any) => void) => {
    const response = createTimeSyncResponse();
    if (payload.rtt !== undefined) {
      processTimeSyncRequest(payload.clientTime, response.serverTime, payload.rtt);
    }
    ack?.(response);
  });
});

httpServer.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
  
  // Start memory monitoring
  startMemoryMonitoring(30000); // Monitor every 30 seconds
  console.log('Memory monitoring started');
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('Shutting down gracefully...');
  cleanupRoundOrchestration();
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('Shutting down gracefully...');
  cleanupRoundOrchestration();
  process.exit(0);
});

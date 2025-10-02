import { Server, Socket } from 'socket.io';
import { PrismaClient, RoundType, ScoreEventType } from '@prisma/client';
import { z } from 'zod';
import { scoreAnswer } from '../scoring.js';
import { prepareRoundPayload } from '../index.js';
import { trackRoundStarted, trackAnswerSubmitted, trackScoreUpdated } from '../utils/analytics.js';
import { prisma } from '../prisma.js';
import { wsRateLimit, wsFloodProtection } from '../middleware/rate-limit.js';
import { trackMediaSync } from '../middleware/monitoring.js';

// Feature flag checking
const checkFeatureFlag = async (feature: string): Promise<boolean> => {
  try {
    const response = await fetch(`http://localhost:${process.env.PORT || 3000}/api/feature-flags/${feature}`);
    if (response.ok) {
      const data = await response.json();
      return data.enabled === true;
    }
  } catch (error) {
    console.warn(`Failed to check feature flag ${feature}:`, error);
  }
  return false;
};

// Round orchestration state
const activeRounds = new Map<string, {
  roundId: string;
  matchId: string;
  roomId: string;
  type: RoundType;
  endAtMs: number;
  tickInterval: NodeJS.Timeout;
  timer: NodeJS.Timeout;
  lastTickTime: number;
}>();

// Schemas
const roundStartSchema = z.object({
  roundId: z.string().min(1),
  type: z.nativeEnum(RoundType),
  payload: z.object({
    questions: z.array(z.record(z.unknown())).optional(),
    durationMs: z.number().positive(),
  }).and(z.record(z.unknown())),
});

const answerSubmitSchema = z.object({
  roomId: z.string().min(1),
  roundId: z.string().min(1),
  teamId: z.string().min(1),
  submission: z.record(z.unknown()),
}).refine((data) => {
  // Additional validation based on round type
  const submission = data.submission;
  
  // For Odd One Out rounds, validate selectedOption
  if (submission.selectedOption !== undefined) {
    return typeof submission.selectedOption === 'number' && 
           submission.selectedOption >= 0 && 
           submission.selectedOption <= 7;
  }
  
  return true;
}, {
  message: "selectedOption must be a number between 0 and 7",
  path: ["submission", "selectedOption"]
});

// Round orchestration functions
let globalIo: Server;

export function setupRoundOrchestration(io: Server) {
  globalIo = io;
  io.on('connection', (socket: Socket) => {
    // Host starts a round
    socket.on('round:start', async (payload: unknown, ack?: (response: any) => void) => {
      try {
        const validated = roundStartSchema.parse(payload);
        
        // Apply rate limiting
        await wsRateLimit(socket.id, validated.roomId, 'round_start');
        await wsFloodProtection(socket.id, validated.roomId);
        
        const result = await startRound(validated, socket);
        ack?.({ ok: true, ...result });
      } catch (error: any) {
        console.error('round:start error:', error);
        if (error.message === 'rate_limited' || error.message === 'flood_detected') {
          ack?.({ ok: false, error: 'Rate limited. Please slow down.' });
        } else {
          ack?.({ ok: false, error: error.message || 'Failed to start round' });
        }
      }
    });

    // Player submits an answer
    socket.on('answer:submit', async (payload: unknown, ack?: (response: any) => void) => {
      try {
        const validated = answerSubmitSchema.parse(payload);
        
        // Apply rate limiting
        await wsRateLimit(socket.id, validated.roomId, 'answer_submit');
        await wsFloodProtection(socket.id, validated.roomId);
        
        const result = await submitAnswer(validated, socket);
        ack?.({ ok: true, ...result });
      } catch (error: any) {
        console.error('answer:submit error:', error);
        if (error.message === 'rate_limited' || error.message === 'flood_detected') {
          ack?.({ ok: false, error: 'Rate limited. Please slow down.' });
        } else {
          ack?.({ ok: false, error: error.message || 'Failed to submit answer' });
        }
      }
    });

    // Host finishes a round early
    socket.on('round:finish', async (roundId: string, ack?: (response: any) => void) => {
      try {
        await finishRound(roundId);
        ack?.({ ok: true });
      } catch (error: any) {
        console.error('round:finish error:', error);
        ack?.({ ok: false, error: error.message || 'Failed to finish round' });
      }
    });
  });
}

async function startRound(params: z.infer<typeof roundStartSchema>, socket: Socket) {
  const { roundId: clientRoundId, type, payload } = params;
  
  // Extract roomId from socket data or payload
  const roomId = socket.data.roomId || payload.roomId;
  if (!roomId) {
    throw new Error('Room ID not found');
  }

  // Check feature flags for specific round types
  if (type === 'GEOMAP' && !(await checkFeatureFlag('geoMap'))) {
    throw new Error('GeoMap rounds are currently disabled');
  }
  if (type === 'MELODY' && !(await checkFeatureFlag('melodyRound'))) {
    throw new Error('Melody rounds are currently disabled');
  }
  if (type === 'SCENE' && !(await checkFeatureFlag('sceneRound'))) {
    throw new Error('Scene rounds are currently disabled');
  }
  if ((type === 'MELODY' || type === 'SCENE') && !(await checkFeatureFlag('mediaRounds'))) {
    throw new Error('Media rounds are currently disabled');
  }

  // Verify host permissions
  const participant = await prisma.participant.findFirst({
    where: { socketId: socket.id, role: 'HOST' },
    include: { room: true },
  });

  if (!participant || participant.room.id !== roomId) {
    throw new Error('Unauthorized: Only hosts can start rounds');
  }

  // Get or create active match
  const match = await prisma.match.findFirst({
    where: { roomId, finishedAt: null },
    orderBy: { startedAt: 'desc' },
  }) ?? await prisma.match.create({ data: { roomId } });

  // Extract duration from payload
  const durationMs = payload.durationMs;
  
  // Get questions from payload
  const questions = payload.questions || [];
  
  // Prepare round payload
  const prepared = prepareRoundPayload({
    type: type,
    durationMs: durationMs,
    question: questions.length > 0 ? {
      id: clientRoundId,
      locale: 'ru',
      category: 'general',
      payload: questions[0] as Record<string, unknown>,
    } : null,
    overrides: payload,
  });

  // Create round in database
  const createdRound = await prisma.round.create({
    data: {
      matchId: match.id,
      type: type,
      payload: prepared.storedPayload as any,
      startedAt: new Date(),
    },
  });

  // Update room status
  await prisma.room.update({
    where: { id: roomId },
    data: { status: 'PLAYING' },
  });

  const endAtMs = Date.now() + prepared.durationMs;

  // Store round state
  const roundState = {
    roundId: createdRound.id,
    matchId: match.id,
    roomId,
    type: type,
    endAtMs,
    tickInterval: setInterval(() => {
      broadcastRoundTick(roomId, endAtMs);
    }, 1000), // 1 second ticks
    timer: setTimeout(() => {
      finishRound(createdRound.id);
    }, prepared.durationMs),
    lastTickTime: Date.now(), // Track last tick to avoid duplicate ticks
  };

  activeRounds.set(createdRound.id, roundState);

  // Get room info for analytics
  const room = await prisma.room.findUnique({
    where: { id: roomId },
    include: { participants: true }
  });

  // Track round started analytics
  if (room) {
    trackRoundStarted({
      room_id: roomId,
      room_code: room.code,
      round_id: createdRound.id,
      match_id: match.id,
      round_type: type,
      duration_ms: prepared.durationMs,
      question_id: clientRoundId,
      participants_count: room.participants.length,
    });
  }

  // Broadcast round start to all clients
  const roundStartEvent = {
    type: 'round:start' as const,
    timestamp: Date.now(),
    eventId: `round_start_${createdRound.id}_${Date.now()}`,
    roomId,
    data: {
      roundId: createdRound.id,
      matchId: match.id,
      roundType: type,
      payload: prepared.clientPayload,
      endAtMs,
      totalMs: prepared.durationMs,
      questionId: clientRoundId,
    }
  };
  
  console.log('🚀 Broadcasting round:start to room', roomId, ':', roundStartEvent);
  globalIo.to(roomId).emit('round:start', roundStartEvent);

  // Log score event
  await logScoreEvent({
    matchId: match.id,
    roundId: createdRound.id,
    teamId: '', // No specific team for round start
    type: 'ROUND_BONUS',
    scoreDelta: 0,
    reason: `Round started: ${round.type}`,
    metadata: { roundType: round.type, durationMs: prepared.durationMs },
  });

  return {
    roundId: createdRound.id,
    matchId: match.id,
    endAtMs,
  };
}

async function submitAnswer(params: z.infer<typeof answerSubmitSchema>, socket: Socket) {
  const { roomId, roundId, teamId, submission } = params;

  // Verify participant permissions
  const participant = await prisma.participant.findFirst({
    where: { socketId: socket.id, roomId, teamId },
    include: { team: true },
  });

  if (!participant || !participant.team) {
    throw new Error('Unauthorized: Invalid participant or team');
  }

  // Get round and verify it's active
  const round = await prisma.round.findUnique({
    where: { id: roundId },
    include: { match: true },
  });

  if (!round) {
    throw new Error('Round not found');
  }

  if (round.endedAt) {
    throw new Error('Round already finished');
  }

  if (round.match.roomId !== roomId) {
    throw new Error('Round does not belong to this room');
  }

  // Check if round is still active
  const activeRound = activeRounds.get(roundId);
  if (!activeRound || Date.now() >= activeRound.endAtMs) {
    throw new Error('Round has ended');
  }

  // Calculate scoring
  const storedPayload = round.payload as Record<string, unknown> | null;
  const totalMs = Number((storedPayload as any)?.durationMs ?? 0);
  const elapsedMs = totalMs > 0 ? Math.max(0, totalMs - Math.max(0, activeRound.endAtMs - Date.now())) : 0;

  const result = scoreAnswer(round.type, storedPayload, submission, {
    elapsedMs,
    totalMs,
  });

  // Create answer record
  const answer = await prisma.answer.create({
    data: {
      matchId: round.matchId,
      roundId: round.id,
      teamId: participant.team.id,
      payload: submission as any,
      correct: result.correct,
      scoreDelta: result.scoreDelta,
      processedAt: new Date(),
    },
  });

  // Update team score
  if (result.scoreDelta !== 0) {
    await prisma.team.update({
      where: { id: participant.team.id },
      data: { score: { increment: result.scoreDelta } },
    });
  }

  // Get room info for analytics
  const room = await prisma.room.findUnique({
    where: { id: roomId }
  });

  // Track answer submitted analytics
  if (room) {
    trackAnswerSubmitted({
      room_id: roomId,
      room_code: room.code,
      round_id: round.id,
      match_id: round.matchId,
      team_id: participant.team.id,
      team_name: participant.team.name,
      round_type: round.type,
      correct: result.correct,
      score_delta: result.scoreDelta,
      elapsed_ms: elapsedMs,
      response_time_ms: Date.now() - (activeRound.endAtMs - totalMs),
    });
  }

  // Track score updated analytics
  if (room && result.scoreDelta !== 0) {
    trackScoreUpdated({
      room_id: roomId,
      room_code: room.code,
      team_id: participant.team.id,
      team_name: participant.team.name,
      score_delta: result.scoreDelta,
      new_score: participant.team.score + result.scoreDelta,
      reason: result.correct ? 'answer_correct' : 'answer_incorrect',
      round_id: round.id,
    });
  }

  // Log score event
  await logScoreEvent({
    matchId: round.matchId,
    roundId: round.id,
    teamId: participant.team.id,
    type: result.correct ? 'ANSWER_CORRECT' : 'ANSWER_INCORRECT',
    scoreDelta: result.scoreDelta,
    reason: result.correct ? 'Correct answer' : 'Incorrect answer',
    metadata: {
      submission,
      elapsedMs,
      totalMs,
      answerId: answer.id,
    },
  });

  // Broadcast score update
  globalIo.to(roomId).emit('match:score', {
    teamId: participant.team.id,
    scoreDelta: result.scoreDelta,
  });

  // Broadcast round result if this was the final answer
  const teams = await getCurrentScoreboard(roomId);
  const roundResultEvent = {
    type: 'round:result' as const,
    timestamp: Date.now(),
    eventId: `round_result_${round.id}_${Date.now()}`,
    roomId,
    data: {
      roundId: round.id,
      matchId: round.matchId,
      roomId,
      teams,
      details: {
        lastAnswer: {
          teamId: participant.team.id,
          teamName: participant.team.name,
          correct: result.correct,
          scoreDelta: result.scoreDelta,
        },
      },
    }
  };
  
  console.log('🏁 Broadcasting round:result to room', roomId, ':', roundResultEvent);
  globalIo.to(roomId).emit('round:result', roundResultEvent);

  return {
    correct: result.correct,
    scoreDelta: result.scoreDelta,
    answerId: answer.id,
  };
}

async function finishRound(roundId: string) {
  const activeRound = activeRounds.get(roundId);
  if (!activeRound) {
    return; // Round already finished or doesn't exist
  }

  // Clear timers
  clearInterval(activeRound.tickInterval);
  clearTimeout(activeRound.timer);
  activeRounds.delete(roundId);

  // Update round in database
  await prisma.round.update({
    where: { id: roundId },
    data: { endedAt: new Date() },
  });

  // Get final scoreboard
  const teams = await getCurrentScoreboard(activeRound.roomId);

  // Broadcast round result
  const roundResultEvent = {
    type: 'round:result' as const,
    timestamp: Date.now(),
    eventId: `round_result_${activeRound.roundId}_${Date.now()}`,
    roomId: activeRound.roomId,
    data: {
      roundId: activeRound.roundId,
      matchId: activeRound.matchId,
      roomId: activeRound.roomId,
      teams,
      details: {
        finished: true,
        finishedAt: Date.now(),
      },
    }
  };
  
  console.log('🏁 Broadcasting round:result to room', activeRound.roomId, ':', roundResultEvent);
  globalIo.to(activeRound.roomId).emit('round:result', roundResultEvent);

  // Log round completion event
  await logScoreEvent({
    matchId: activeRound.matchId,
    roundId: activeRound.roundId,
    teamId: '', // No specific team for round finish
    type: 'ROUND_BONUS',
    scoreDelta: 0,
    reason: `Round finished: ${activeRound.type}`,
    metadata: { roundType: activeRound.type, finishedAt: Date.now() },
  });
}

function broadcastRoundTick(roomId: string, endAtMs: number) {
  const now = Date.now();
  const remainingMs = Math.max(0, endAtMs - now);
  
  // Find the active round for this room
  const activeRound = Array.from(activeRounds.values()).find(r => r.roomId === roomId);
  if (!activeRound) return;
  
  // Avoid duplicate ticks within the same second
  if (now - activeRound.lastTickTime < 1000) {
    return;
  }
  
  // Update last tick time
  activeRound.lastTickTime = now;
  
  const totalMs = endAtMs - (endAtMs - remainingMs);
  
  const tickEvent = {
    type: 'round:tick' as const,
    timestamp: now,
    eventId: `round_tick_${activeRound.roundId}_${now}`,
    roomId,
    data: {
      roundId: activeRound.roundId,
      remainingMs,
      endAtMs,
      totalMs,
      serverTime: now,
      progress: totalMs > 0 ? (totalMs - remainingMs) / totalMs : 0
    }
  };
  
  // Only log every 10 seconds to reduce noise
  if (remainingMs % 10000 < 1000) {
    console.log('⏰ Broadcasting round:tick to room', roomId, ':', tickEvent);
  }
  
  // Broadcast to room (one message per room, not per client)
  globalIo.to(roomId).emit('round:tick', tickEvent);

  // Auto-finish if time is up
  if (remainingMs <= 0) {
    finishRound(activeRound.roundId);
  }
}

async function getCurrentScoreboard(roomId: string) {
  return await prisma.team.findMany({
    where: { roomId },
    orderBy: { score: 'desc' },
    select: { id: true, name: true, score: true, color: true },
  });
}

async function logScoreEvent(params: {
  matchId: string;
  roundId?: string;
  teamId: string;
  type: ScoreEventType;
  scoreDelta: number;
  reason?: string;
  metadata?: Record<string, unknown>;
}) {
  if (params.teamId) {
    await prisma.scoreEvent.create({
      data: {
        matchId: params.matchId,
        roundId: params.roundId,
        teamId: params.teamId,
        type: params.type,
        scoreDelta: params.scoreDelta,
        reason: params.reason,
        metadata: params.metadata as any,
      },
    });
  }
}

// Cleanup function for graceful shutdown
export function cleanupRoundOrchestration() {
  for (const [roundId, roundState] of activeRounds) {
    clearInterval(roundState.tickInterval);
    clearTimeout(roundState.timer);
  }
  activeRounds.clear();
}

import { z } from 'zod';
import { Locale, RoundType } from '@prisma/client';

export const joinSchema = z.object({
  name: z.string().trim().min(1).max(64),
  role: z.enum(['host', 'player', 'spectator']),
  teamName: z.string().trim().min(1).max(64).optional(),
  teamId: z.string().trim().optional(),
});

export const createRoomSchema = z.object({
  locale: z.nativeEnum(Locale).optional().default(Locale.ru),
});

export type JoinInput = z.infer<typeof joinSchema>;

export const questionQuerySchema = z.object({
  type: z.nativeEnum(RoundType).optional(),
  locale: z.nativeEnum(Locale).optional(),
  category: z.string().min(1).optional(),
  packId: z.string().min(1).optional(),
});

export const questionInputSchema = z.object({
  type: z.nativeEnum(RoundType),
  locale: z.nativeEnum(Locale),
  category: z.string().min(1),
  difficulty: z.number().int().min(0).max(10).optional().default(0),
  payload: z.record(z.string(), z.unknown()),
  source: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

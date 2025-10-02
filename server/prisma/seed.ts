import { PrismaClient, Locale, RoundType, Prisma } from '@prisma/client';
import { join } from 'node:path';
import { StreamUtils } from '../src/utils/stream-utils.js';

const prisma = new PrismaClient();

async function loadJson<T>(relativePath: string): Promise<T> {
  const file = join(process.cwd(), '..', 'src', 'data', relativePath);
  const content = (await StreamUtils.readFileStream(file)).toString('utf-8');
  return JSON.parse(content) as T;
}

async function seedQuestions() {
  const blitz = await loadJson<Array<Record<string, unknown>>>('blitz.en.json');
  const factMyth = await loadJson<Array<Record<string, unknown>>>('factmyth.en.json');
  const timeline = await loadJson<Array<Record<string, unknown>>>('timeline.en.json');
  const melody = await loadJson<Array<Record<string, unknown>>>('melody.meta.json');

  await prisma.submission.deleteMany();
  await prisma.round.deleteMany();
  await prisma.match.deleteMany();
  await prisma.team.deleteMany();
  await prisma.participant.deleteMany();
  await prisma.room.deleteMany();
  await prisma.question.deleteMany();

  await prisma.question.createMany({
    data: [
      ...blitz.map((item) => ({
        type: RoundType.BLITZ,
        locale: Locale.en,
        category: String(item.category ?? 'general'),
        difficulty: Number(item.difficulty ?? 0),
        payload: item as Prisma.InputJsonValue,
        source: item.source ? String(item.source) : null,
        tags: Array.isArray(item.tags) ? (item.tags as string[]).join(',') : '',
      })),
      ...factMyth.map((item) => ({
        type: RoundType.FACT_MYTH,
        locale: Locale.en,
        category: String(item.category ?? 'general'),
        difficulty: Number(item.difficulty ?? 0),
        payload: item as Prisma.InputJsonValue,
        source: item.source ? String(item.source) : null,
        tags: Array.isArray(item.tags) ? (item.tags as string[]).join(',') : '',
      })),
      ...timeline.map((item) => ({
        type: RoundType.TIMELINE,
        locale: Locale.en,
        category: String(item.category ?? 'history'),
        difficulty: Number(item.difficulty ?? 0),
        payload: item as Prisma.InputJsonValue,
        source: item.source ? String(item.source) : null,
        tags: Array.isArray(item.tags) ? (item.tags as string[]).join(',') : '',
      })),
      ...melody.map((item) => ({
        type: RoundType.MELODY,
        locale: Locale.en,
        category: 'music',
        difficulty: 0,
        payload: item as Prisma.InputJsonValue,
        source: 'demo-media',
        tags: ['melody'],
      })),
    ],
  });
}

async function main() {
  await seedQuestions();
}

main()
  .catch((error) => {
    console.error('Seed failed', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

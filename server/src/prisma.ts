import { PrismaClient } from '@prisma/client';
import { MockPrisma } from './mock-data.js';

// Check if database is available
const isDatabaseAvailable = process.env.DATABASE_URL && process.env.DATABASE_URL.trim() !== '';

export const prisma = isDatabaseAvailable ? new PrismaClient() : new MockPrisma() as any;

if (!isDatabaseAvailable) {
  console.log('Database disabled for development mode - using mock data');
}

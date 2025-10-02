/**
 * Enhanced Anti-Spam Protection
 * 
 * Provides comprehensive spam detection and prevention for answer submissions
 * and other user-generated content.
 */

import { Request, Response, NextFunction } from 'express';
import { redis } from '../redis.js';

// Spam detection patterns
const SPAM_PATTERNS = [
  // Excessive repetition
  /(.)\1{4,}/g, // Repeated characters
  /(.)\1{2,}\s*(.)\2{2,}\s*(.)\3{2,}/g, // Repeated word patterns
  
  // Common spam keywords
  /\b(click|here|now|free|win|prize|money|earn|make|dollars?|buy|sell|discount|offer|deal)\b/gi,
  /\b(viagra|casino|poker|lottery|winner|congratulations|urgent|limited|act now)\b/gi,
  /\b(admin|moderator|mod|owner|creator|developer|staff|support|help|support)\b/gi,
  
  // URLs and links
  /https?:\/\/[^\s]+/g,
  /www\.[^\s]+/g,
  /[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
  
  // HTML tags
  /<[^>]*>/g,
  
  // Excessive special characters
  /[!@#$%^&*()_+=\[\]{}|;':",./<>?\\`~]{5,}/g,
  
  // Excessive caps
  /[A-Z]{5,}/g,
  
  // Long number sequences
  /\d{10,}/g,
  
  // Suspicious patterns
  /(.)\1{3,}/g, // 4+ repeated characters
  /(.)\1{2,}\s*(.)\2{2,}/g, // Repeated word patterns
];

// Content quality checks
const QUALITY_CHECKS = {
  minLength: 1,
  maxLength: 1000,
  maxLines: 20,
  maxSpecialCharRatio: 0.5,
  maxWordRepetition: 3,
  maxConsecutiveSpaces: 3,
};

export interface SpamCheckResult {
  isSpam: boolean;
  reasons: string[];
  confidence: number; // 0-1
}

export function checkForSpam(text: string): SpamCheckResult {
  if (!text || typeof text !== 'string') {
    return { isSpam: false, reasons: [], confidence: 0 };
  }

  const reasons: string[] = [];
  let confidence = 0;

  // Basic length checks
  if (text.length < QUALITY_CHECKS.minLength) {
    reasons.push('Content too short');
    confidence += 0.3;
  }

  if (text.length > QUALITY_CHECKS.maxLength) {
    reasons.push('Content too long');
    confidence += 0.4;
  }

  // Line count check
  const lines = text.split('\n');
  if (lines.length > QUALITY_CHECKS.maxLines) {
    reasons.push('Too many line breaks');
    confidence += 0.3;
  }

  // Special character ratio
  const specialCharCount = (text.match(/[^a-zA-Z0-9\s]/g) || []).length;
  const specialCharRatio = specialCharCount / text.length;
  if (specialCharRatio > QUALITY_CHECKS.maxSpecialCharRatio) {
    reasons.push('Excessive special characters');
    confidence += 0.4;
  }

  // Word repetition check
  const words = text.toLowerCase().split(/\s+/);
  const wordCounts: Record<string, number> = {};
  
  for (const word of words) {
    if (word.length > 3) {
      wordCounts[word] = (wordCounts[word] || 0) + 1;
    }
  }

  for (const [word, count] of Object.entries(wordCounts)) {
    if (count > QUALITY_CHECKS.maxWordRepetition) {
      reasons.push(`Word "${word}" repeated ${count} times`);
      confidence += 0.2;
    }
  }

  // Consecutive spaces check
  if (text.includes(' '.repeat(QUALITY_CHECKS.maxConsecutiveSpaces + 1))) {
    reasons.push('Excessive consecutive spaces');
    confidence += 0.2;
  }

  // Pattern matching
  for (const pattern of SPAM_PATTERNS) {
    if (pattern.test(text)) {
      reasons.push(`Matches spam pattern: ${pattern.source}`);
      confidence += 0.3;
    }
  }

  // Check for suspicious character sequences
  if (text.match(/[a-zA-Z]{20,}/)) {
    reasons.push('Suspicious long character sequence');
    confidence += 0.3;
  }

  // Check for excessive punctuation
  const punctuationCount = (text.match(/[.!?]{3,}/g) || []).length;
  if (punctuationCount > 2) {
    reasons.push('Excessive punctuation');
    confidence += 0.2;
  }

  return {
    isSpam: confidence > 0.5,
    reasons,
    confidence: Math.min(confidence, 1),
  };
}

// Redis-based spam tracking
export async function trackSpamAttempt(ip: string, roomId: string, reason: string) {
  try {
    const key = `spam_attempts:${ip}:${roomId}`;
    const window = Math.floor(Date.now() / 60000); // 1 minute window
    const redisKey = `${key}:${window}`;
    
    await redis?.incr(redisKey);
    await redis?.expire(redisKey, 60);
    
    // Log the spam attempt
    await redis?.lpush(`spam_log:${ip}`, JSON.stringify({
      timestamp: new Date().toISOString(),
      roomId,
      reason,
    }));
    
    // Keep only last 10 spam attempts
    await redis?.ltrim(`spam_log:${ip}`, 0, 9);
  } catch (error) {
    console.error('Failed to track spam attempt:', error);
  }
}

export async function getSpamAttempts(ip: string, roomId: string): Promise<number> {
  try {
    const key = `spam_attempts:${ip}:${roomId}`;
    const window = Math.floor(Date.now() / 60000);
    const redisKey = `${key}:${window}`;
    
    const attempts = await redis?.get(redisKey);
    return parseInt(attempts || '0', 10);
  } catch (error) {
    console.error('Failed to get spam attempts:', error);
    return 0;
  }
}

export async function isSpamBlocked(ip: string, roomId: string): Promise<boolean> {
  try {
    const attempts = await getSpamAttempts(ip, roomId);
    return attempts >= 5; // Block after 5 spam attempts in 1 minute
  } catch (error) {
    console.error('Failed to check spam block status:', error);
    return false;
  }
}

// Enhanced anti-spam middleware
export const antiSpamMiddleware = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ip = req.ip || req.connection.remoteAddress || 'unknown';
    const roomId = req.body?.roomId || req.params?.roomId || 'unknown';
    
    // Check if IP is already blocked for this room
    if (await isSpamBlocked(ip, roomId)) {
      return res.status(429).json({
        error: 'Spam blocked',
        message: 'Too many spam attempts. Please try again later.',
        retryAfter: 60
      });
    }

    // Check submission content
    const { submission } = req.body;
    if (submission && typeof submission === 'object') {
      const textFields = extractTextFields(submission);
      
      for (const text of textFields) {
        const spamCheck = checkForSpam(text);
        
        if (spamCheck.isSpam) {
          // Track the spam attempt
          await trackSpamAttempt(ip, roomId, spamCheck.reasons.join(', '));
          
          return res.status(400).json({
            error: 'Spam detected',
            message: 'Your submission appears to be spam and has been rejected.',
            reasons: spamCheck.reasons,
            confidence: spamCheck.confidence
          });
        }
      }
    }

    next();
  } catch (error) {
    console.error('Anti-spam middleware error:', error);
    next(); // Continue on error to avoid blocking legitimate requests
  }
};

// Extract text fields from submission object
function extractTextFields(obj: any, fields: string[] = []): string[] {
  if (typeof obj === 'string') {
    fields.push(obj);
  } else if (typeof obj === 'object' && obj !== null) {
    for (const value of Object.values(obj)) {
      extractTextFields(value, fields);
    }
  }
  return fields;
}

// WebSocket anti-spam protection
export async function checkWebSocketSpam(socketId: string, roomId: string, content: string): Promise<SpamCheckResult> {
  const spamCheck = checkForSpam(content);
  
  if (spamCheck.isSpam) {
    // Track spam attempt for WebSocket
    try {
      const key = `ws_spam:${socketId}:${roomId}`;
      const window = Math.floor(Date.now() / 60000);
      const redisKey = `${key}:${window}`;
      
      await redis?.incr(redisKey);
      await redis?.expire(redisKey, 60);
    } catch (error) {
      console.error('Failed to track WebSocket spam:', error);
    }
  }
  
  return spamCheck;
}

// Rate limiting for spam attempts
export async function checkSpamRateLimit(socketId: string, roomId: string): Promise<boolean> {
  try {
    const key = `ws_spam:${socketId}:${roomId}`;
    const window = Math.floor(Date.now() / 60000);
    const redisKey = `${key}:${window}`;
    
    const attempts = await redis?.get(redisKey);
    const count = parseInt(attempts || '0', 10);
    
    return count < 3; // Allow max 3 spam attempts per minute
  } catch (error) {
    console.error('Failed to check spam rate limit:', error);
    return true; // Allow on error
  }
}

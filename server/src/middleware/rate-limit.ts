import { Request, Response, NextFunction } from 'express';
import { redis } from '../redis.js';

// WAF (Web Application Firewall) patterns for attack detection
const WAF_PATTERNS = {
  // SQL Injection patterns
  SQL_INJECTION: [
    /(\b(union|select|insert|update|delete|drop|create|alter|exec|execute)\b)/gi,
    /(\b(or|and)\s+\d+\s*=\s*\d+)/gi,
    /(\b(union|select).*from)/gi,
    /(;|\||&|\$|%27|%22)/gi,
    /(\b(script|javascript|vbscript|onload|onerror|onclick)\b)/gi,
  ],
  // XSS patterns
  XSS: [
    /<script[^>]*>.*?<\/script>/gi,
    /<iframe[^>]*>.*?<\/iframe>/gi,
    /<object[^>]*>.*?<\/object>/gi,
    /<embed[^>]*>.*?<\/embed>/gi,
    /javascript:/gi,
    /vbscript:/gi,
    /on\w+\s*=/gi,
    /<[^>]*script/gi,
  ],
  // Path traversal patterns
  PATH_TRAVERSAL: [
    /\.\.\//g,
    /\.\.\\/g,
    /%2e%2e%2f/gi,
    /%2e%2e%5c/gi,
    /\.\.%2f/gi,
    /\.\.%5c/gi,
  ],
  // Command injection patterns
  COMMAND_INJECTION: [
    /[;&|`$]/g,
    /\b(cat|ls|pwd|whoami|id|uname|ps|netstat|ifconfig)\b/gi,
    /\b(rm|del|mkdir|rmdir|copy|move)\b/gi,
    /\b(wget|curl|nc|telnet|ssh|ftp)\b/gi,
  ],
  // Suspicious patterns
  SUSPICIOUS: [
    /eval\s*\(/gi,
    /exec\s*\(/gi,
    /system\s*\(/gi,
    /shell_exec\s*\(/gi,
    /passthru\s*\(/gi,
    /proc_open\s*\(/gi,
    /popen\s*\(/gi,
  ],
};

// WAF detection function
const detectWAFThreats = (req: Request): { threat: string; pattern: string } | null => {
  const url = req.url;
  const query = req.query;
  const body = req.body;
  const headers = req.headers;
  
  // Combine all input for analysis
  const input = [
    url,
    JSON.stringify(query),
    JSON.stringify(body),
    JSON.stringify(headers),
  ].join(' ').toLowerCase();
  
  // Check each WAF pattern category
  for (const [category, patterns] of Object.entries(WAF_PATTERNS)) {
    for (const pattern of patterns) {
      if (pattern.test(input)) {
        return { threat: category, pattern: pattern.source };
      }
    }
  }
  
  return null;
};

// Enhanced rate limiter with WAF protection
export const createWAFRateLimit = (options: {
  windowMs: number;
  max: number;
  keyGenerator?: (req: Request) => string;
  skipSuccessfulRequests?: boolean;
  skipFailedRequests?: boolean;
  enableWAF?: boolean;
  wafThreshold?: number; // Number of WAF violations before blocking
}) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      // WAF threat detection
      if (options.enableWAF) {
        const threat = detectWAFThreats(req);
        if (threat) {
          // Log WAF violation
          console.warn(`WAF violation detected: ${threat.threat} from ${req.ip}`, {
            ip: req.ip,
            url: req.url,
            userAgent: req.get('User-Agent'),
            threat: threat.threat,
            pattern: threat.pattern,
            timestamp: new Date().toISOString(),
          });
          
          // Check if IP should be temporarily blocked
          const wafKey = `waf_violations:${req.ip}`;
          const violations = await redis?.incr(wafKey) || 0;
          
          if (violations === 1) {
            await redis?.expire(wafKey, 3600); // 1 hour
          }
          
          if (violations >= (options.wafThreshold || 5)) {
            return res.status(403).json({
              error: 'Access Denied',
              message: 'Suspicious activity detected. Access temporarily restricted.',
              retryAfter: 3600
            });
          }
        }
      }
      
      const key = options.keyGenerator ? options.keyGenerator(req) : `rate_limit:${req.ip}`;
      const window = Math.floor(Date.now() / options.windowMs);
      const redisKey = `${key}:${window}`;
      
      const current = await redis?.incr(redisKey) || 0;
      
      if (current === 1) {
        await redis?.expire(redisKey, Math.ceil(options.windowMs / 1000));
      }
      
      if (current > options.max) {
        return res.status(429).json({
          error: 'Too Many Requests',
          message: 'Rate limit exceeded. Please try again later.',
          retryAfter: Math.ceil(options.windowMs / 1000)
        });
      }
      
      // Add rate limit headers
      res.set({
        'X-RateLimit-Limit': options.max.toString(),
        'X-RateLimit-Remaining': Math.max(0, options.max - current).toString(),
        'X-RateLimit-Reset': new Date(Date.now() + options.windowMs).toISOString()
      });
      
      next();
    } catch (error) {
      console.error('WAF Rate limit error:', error);
      next(); // Continue on error to avoid blocking requests
    }
  };
};

// Redis-based rate limiter for more accurate distributed rate limiting
export const createRedisRateLimit = (options: {
  windowMs: number;
  max: number;
  keyGenerator?: (req: Request) => string;
  skipSuccessfulRequests?: boolean;
  skipFailedRequests?: boolean;
}) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const key = options.keyGenerator ? options.keyGenerator(req) : `rate_limit:${req.ip}`;
      const window = Math.floor(Date.now() / options.windowMs);
      const redisKey = `${key}:${window}`;
      
      const current = await redis?.incr(redisKey) || 0;
      
      if (current === 1) {
        await redis?.expire(redisKey, Math.ceil(options.windowMs / 1000));
      }
      
      if (current > options.max) {
        return res.status(429).json({
          error: 'Too Many Requests',
          message: 'Rate limit exceeded. Please try again later.',
          retryAfter: Math.ceil(options.windowMs / 1000)
        });
      }
      
      // Add rate limit headers
      res.set({
        'X-RateLimit-Limit': options.max.toString(),
        'X-RateLimit-Remaining': Math.max(0, options.max - current).toString(),
        'X-RateLimit-Reset': new Date(Date.now() + options.windowMs).toISOString()
      });
      
      next();
    } catch (error) {
      console.error('Rate limit error:', error);
      next(); // Continue on error to avoid blocking requests
    }
  };
};

// General API rate limiting with WAF protection
export const generalRateLimit = createWAFRateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per window (restored to production values)
  keyGenerator: (req) => `api:${req.ip}`,
  enableWAF: true,
  wafThreshold: 3, // Block after 3 WAF violations
});

// Strict rate limiting for sensitive endpoints with WAF protection
export const strictRateLimit = createWAFRateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 10 requests per window (restored to production values)
  keyGenerator: (req) => `strict:${req.ip}`,
  enableWAF: true,
  wafThreshold: 2, // Block after 2 WAF violations
});

// User-based rate limiting (when user is authenticated)
export const userRateLimit = createWAFRateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200, // 200 requests per 15 minutes per user
  keyGenerator: (req) => {
    const userId = (req as any).user?.id || req.body?.userId || req.query?.userId;
    return userId ? `user:${userId}` : `api:${req.ip}`;
  },
  enableWAF: true,
  wafThreshold: 5,
});

// Room-based rate limiting
export const roomRateLimit = createWAFRateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 50, // 50 requests per minute per room
  keyGenerator: (req) => {
    const roomId = req.body?.roomId || req.params?.roomId || req.query?.roomId;
    return roomId ? `room:${roomId}` : `api:${req.ip}`;
  },
  enableWAF: true,
  wafThreshold: 3,
});

// Media upload rate limiting with WAF protection
export const mediaUploadRateLimit = createWAFRateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5, // 5 uploads per hour
  keyGenerator: (req) => `media_upload:${req.ip}`,
  enableWAF: true,
  wafThreshold: 2, // Block after 2 WAF violations
});

// Room creation rate limiting with WAF protection
export const roomCreationRateLimit = createWAFRateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10, // 10 rooms per hour
  keyGenerator: (req) => `room_creation:${req.ip}`,
  enableWAF: true,
  wafThreshold: 2,
});

// Answer submission rate limiting (per room) with WAF protection
export const answerSubmissionRateLimit = createWAFRateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // 10 answers per minute per room
  keyGenerator: (req) => {
    const roomId = req.body?.roomId || req.params?.roomId || 'unknown';
    return `answer_submission:${req.ip}:${roomId}`;
  },
  enableWAF: true,
  wafThreshold: 3,
});

// Slow down middleware for gradual response delays
export const speedLimiter = createRedisRateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50, // Start limiting after 50 requests
  keyGenerator: (req) => `slow_down:${req.ip}`,
});

// Enhanced rate limiting for different endpoint types with WAF protection
export const authRateLimit = createWAFRateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 auth attempts per 15 minutes
  keyGenerator: (req) => `auth:${req.ip}`,
  enableWAF: true,
  wafThreshold: 1, // Block immediately on WAF violation for auth
});

export const roomJoinRateLimit = createWAFRateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 20, // 20 room joins per minute
  keyGenerator: (req) => `room_join:${req.ip}`,
  enableWAF: true,
  wafThreshold: 3,
});

export const questionRateLimit = createWAFRateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 30, // 30 question requests per minute
  keyGenerator: (req) => `questions:${req.ip}`,
  enableWAF: true,
  wafThreshold: 3,
});

// Flood protection rate limiting with WAF protection
export const floodProtectionRateLimit = createWAFRateLimit({
  windowMs: 10 * 1000, // 10 seconds
  max: 20, // 20 requests per 10 seconds
  keyGenerator: (req) => `flood:${req.ip}`,
  enableWAF: true,
  wafThreshold: 2,
});

// Enhanced WebSocket rate limiting with user-based controls
export const wsRateLimit = async (socketId: string, roomId: string, action: string, userId?: string, ip?: string) => {
  try {
    // Create multiple rate limit keys for different dimensions
    const baseKey = `ws_rate:${socketId}:${roomId}:${action}`;
    const userKey = userId ? `ws_user:${userId}:${action}` : null;
    const ipKey = ip ? `ws_ip:${ip}:${action}` : null;
    const roomKey = `ws_room:${roomId}:${action}`;
    
    const window = Math.floor(Date.now() / 60000); // 1 minute window
    
    // Check all relevant rate limits
    const checks = [
      { key: `${baseKey}:${window}`, limit: 'socket' },
      ...(userKey ? [{ key: `${userKey}:${window}`, limit: 'user' }] : []),
      ...(ipKey ? [{ key: `${ipKey}:${window}`, limit: 'ip' }] : []),
      { key: `${roomKey}:${window}`, limit: 'room' },
    ];
    
    // Different limits for different actions and dimensions
    const limits: Record<string, Record<string, number>> = {
      'answer_submit': { socket: 5, user: 20, ip: 50, room: 100 },
      'round_start': { socket: 2, user: 5, ip: 10, room: 20 },
      'room_join': { socket: 10, user: 30, ip: 50, room: 200 },
      'room_leave': { socket: 10, user: 30, ip: 50, room: 200 },
      'team_update': { socket: 5, user: 15, ip: 30, room: 50 },
      'message_send': { socket: 20, user: 100, ip: 200, room: 500 },
    };
    
    const actionLimits = limits[action] || { socket: 10, user: 50, ip: 100, room: 200 };
    
    for (const check of checks) {
      const current = await redis?.incr(check.key) || 0;
      
      if (current === 1) {
        await redis?.expire(check.key, 60);
      }
      
      const limit = actionLimits[check.limit as keyof typeof actionLimits] || 100;
      
      if (current > limit) {
        throw new Error(`rate_limited_${check.limit}`);
      }
    }
    
    return true;
  } catch (error) {
    console.error('WebSocket rate limit error:', error);
    throw error;
  }
};

// Enhanced WebSocket flood protection with user-based controls
export const wsFloodProtection = async (socketId: string, roomId: string, userId?: string, ip?: string) => {
  try {
    const baseKey = `ws_flood:${socketId}:${roomId}`;
    const userKey = userId ? `ws_flood_user:${userId}` : null;
    const ipKey = ip ? `ws_flood_ip:${ip}` : null;
    const roomKey = `ws_flood_room:${roomId}`;
    
    const window = Math.floor(Date.now() / 10000); // 10 second window
    
    // Check all relevant flood protection limits
    const checks = [
      { key: `${baseKey}:${window}`, limit: 30 }, // 30 events per 10 seconds per socket
      ...(userKey ? [{ key: `${userKey}:${window}`, limit: 100 }] : []), // 100 events per 10 seconds per user
      ...(ipKey ? [{ key: `${ipKey}:${window}`, limit: 200 }] : []), // 200 events per 10 seconds per IP
      { key: `${roomKey}:${window}`, limit: 500 }, // 500 events per 10 seconds per room
    ];
    
    for (const check of checks) {
      const current = await redis?.incr(check.key) || 0;
      
      if (current === 1) {
        await redis?.expire(check.key, 10);
      }
      
      if (current > check.limit) {
        throw new Error('flood_detected');
      }
    }
    
    return true;
  } catch (error) {
    console.error('WebSocket flood protection error:', error);
    throw error;
  }
};

// Enhanced connection rate limiting for new WebSocket connections
export const wsConnectionRateLimit = async (ip: string, userId?: string) => {
  try {
    const ipKey = `ws_connection:${ip}`;
    const userKey = userId ? `ws_connection_user:${userId}` : null;
    
    const window = Math.floor(Date.now() / 60000); // 1 minute window
    
    // Check IP-based connection limit
    const ipCurrent = await redis?.incr(`${ipKey}:${window}`) || 0;
    if (ipCurrent === 1) {
      await redis?.expire(`${ipKey}:${window}`, 60);
    }
    
    // Allow max 10 connections per minute per IP (restored to production values)
    if (ipCurrent > 10) {
      throw new Error('connection_rate_limited_ip');
    }
    
    // Check user-based connection limit if user is provided
    if (userKey) {
      const userCurrent = await redis?.incr(`${userKey}:${window}`) || 0;
      if (userCurrent === 1) {
        await redis?.expire(`${userKey}:${window}`, 60);
      }
      
      // Allow max 5 connections per minute per user
      if (userCurrent > 5) {
        throw new Error('connection_rate_limited_user');
      }
    }
    
    return true;
  } catch (error) {
    console.error('WebSocket connection rate limit error:', error);
    throw error;
  }
};

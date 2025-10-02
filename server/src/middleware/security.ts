import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';

// Content Security Policy configuration
export const cspConfig = (req: Request, res: Response, next: NextFunction) => {
  res.setHeader('Content-Security-Policy', 
    "default-src 'self'; " +
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
    "font-src 'self' https://fonts.gstatic.com; " +
    "img-src 'self' data: https: blob:; " +
    "media-src 'self' https: blob:; " +
    "script-src 'self'; " +
    "connect-src 'self' wss: ws:; " +
    "object-src 'none'; " +
    "upgrade-insecure-requests"
  );
  next();
};

// Security headers middleware
export const securityHeaders = (req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('X-Download-Options', 'noopen');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
};

// Nickname filtering middleware
export const nicknameFilter = (req: Request, res: Response, next: NextFunction) => {
  const { name } = req.body;
  
  if (name && typeof name === 'string') {
    const filteredName = filterNickname(name);
    if (filteredName !== name) {
      req.body.name = filteredName;
    }
  }
  
  next();
};

// Enhanced nickname filtering function
export const filterNickname = (nickname: string): string => {
  if (!nickname || typeof nickname !== 'string') {
    return `User${Math.floor(Math.random() * 1000)}`;
  }

  // Remove or replace inappropriate content
  let filtered = nickname.trim();
  
  // Remove excessive whitespace
  filtered = filtered.replace(/\s+/g, ' ');
  
  // Remove or replace profanity (enhanced implementation)
  const profanityPatterns = [
    // English profanity
    /\b(shit|fuck|damn|bitch|asshole|bastard|whore|slut|faggot|nigger|retard|cunt|pussy|dick|cock|fag|dyke|tranny)\b/gi,
    // Russian profanity
    /\b(сука|блядь|хуй|пизда|ебать|блять|пиздец|блядство|хуйня|говно|дерьмо|ебаный|ебанутый|заебал|ебануть)\b/gi,
    // Common spam patterns
    /\b(admin|moderator|mod|owner|creator|developer|staff|support|help|system|root|administrator)\b/gi,
    // URLs and links
    /https?:\/\/[^\s]+/gi,
    /www\.[^\s]+/gi,
    /[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/gi,
    // HTML tags
    /<[^>]*>/g,
    // Excessive special characters
    /[!@#$%^&*()_+=\[\]{}|;':",./<>?\\`~]{3,}/g,
    // Suspicious patterns
    /(.)\1{4,}/g, // 5+ repeated characters
    /(.)\1{2,}\s*(.)\2{2,}/g, // Repeated word patterns
  ];
  
  profanityPatterns.forEach(pattern => {
    filtered = filtered.replace(pattern, '***');
  });
  
  // Remove excessive special characters but keep some basic ones
  filtered = filtered.replace(/[^\w\s\-_\.]/g, '');
  
  // Remove repeated characters (more than 2 in a row)
  filtered = filtered.replace(/(.)\1{2,}/g, '$1$1');
  
  // Remove excessive spaces
  filtered = filtered.replace(/\s{3,}/g, '  ');
  
  // Limit length
  filtered = filtered.substring(0, 30);
  
  // Ensure it's not empty after filtering
  if (!filtered.trim()) {
    filtered = `User${Math.floor(Math.random() * 1000)}`;
  }
  
  // Additional validation
  if (filtered.length < 2) {
    filtered = `User${Math.floor(Math.random() * 1000)}`;
  }
  
  // Check for suspicious patterns
  if (filtered.match(/^\d+$/) || filtered.match(/^[^a-zA-Z]*$/)) {
    filtered = `User${Math.floor(Math.random() * 1000)}`;
  }
  
  return filtered;
};

// Re-export enhanced anti-spam middleware
export { antiSpamMiddleware as antiSpam } from './anti-spam.js';


// Media license validation schema
export const mediaLicenseSchema = z.object({
  title: z.string().min(1).max(200),
  author: z.string().min(1).max(100),
  source: z.string().min(1).max(200),
  license: z.enum(['CC0', 'CC-BY', 'CC-BY-SA', 'CC-BY-NC', 'CC-BY-NC-SA', 'CC-BY-ND', 'CC-BY-NC-ND', 'Public Domain', 'Fair Use', 'All Rights Reserved', 'Unknown']),
  attribution: z.string().optional(),
  commercialUse: z.boolean().optional(),
  modificationAllowed: z.boolean().optional(),
});

// Media license validation middleware
export const validateMediaLicense = (req: Request, res: Response, next: NextFunction) => {
  try {
    const { title, author, source, license, attribution, commercialUse, modificationAllowed } = req.body;
    
    const licenseData = {
      title,
      author,
      source,
      license,
      attribution,
      commercialUse,
      modificationAllowed,
    };
    
    const validated = mediaLicenseSchema.parse(licenseData);
    req.body.licenseData = validated;
    
    next();
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'Invalid license data',
        details: error.issues
      });
    }
    next(error);
  }
};

// Enhanced CORS configuration for media assets
export const mediaCorsConfig = (req: Request, res: Response, next: NextFunction) => {
  // Set noindex for media assets and user-generated content
  if (req.path.includes('/media/') || 
      req.path.includes('/api/media/') || 
      req.path.includes('/uploads/') ||
      req.path.includes('/temp/') ||
      req.path.includes('/assets/') ||
      req.path.includes('/static/')) {
    res.set('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
  }
  
  // Set appropriate cache headers for different media types
  if (req.path.endsWith('.m3u8')) {
    // HLS playlists - short cache for dynamic content
    res.set('Cache-Control', 'public, max-age=60, must-revalidate');
    res.set('Content-Type', 'application/vnd.apple.mpegurl');
    res.set('X-Content-Type-Options', 'nosniff');
  } else if (req.path.endsWith('.ts')) {
    // HLS segments - longer cache for static content
    res.set('Cache-Control', 'public, max-age=3600, immutable');
    res.set('Content-Type', 'video/mp2t');
    res.set('X-Content-Type-Options', 'nosniff');
  } else if (req.path.match(/\.(mp4|webm|avi|mov|mkv)$/)) {
    // Video files - long cache with validation
    res.set('Cache-Control', 'public, max-age=86400, must-revalidate');
    res.set('X-Content-Type-Options', 'nosniff');
  } else if (req.path.match(/\.(mp3|wav|aac|m4a|flac|ogg)$/)) {
    // Audio files - long cache with validation
    res.set('Cache-Control', 'public, max-age=86400, must-revalidate');
    res.set('X-Content-Type-Options', 'nosniff');
  } else if (req.path.match(/\.(jpg|jpeg|png|gif|webp|svg|ico)$/)) {
    // Images - very long cache for static assets
    res.set('Cache-Control', 'public, max-age=604800, immutable');
    res.set('X-Content-Type-Options', 'nosniff');
  } else if (req.path.match(/\.(css|js|woff|woff2|ttf|eot)$/)) {
    // Static assets - very long cache
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    res.set('X-Content-Type-Options', 'nosniff');
  }
  
  // Additional security headers for media
  res.set('X-Frame-Options', 'DENY');
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  
  next();
};

// Enhanced noindex middleware for all assets
export const noindexAssets = (req: Request, res: Response, next: NextFunction) => {
  // Set noindex for all asset types and user-generated content
  if (req.path.match(/\.(js|css|png|jpg|jpeg|gif|svg|ico|woff|woff2|ttf|eot|mp3|mp4|webm|avi|mov|pdf|zip|tar|gz|m3u8|ts)$/i) ||
      req.path.includes('/static/') ||
      req.path.includes('/assets/') ||
      req.path.includes('/media/') ||
      req.path.includes('/uploads/') ||
      req.path.includes('/temp/') ||
      req.path.includes('/api/media/') ||
      req.path.includes('/dist/')) {
    res.set('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
    
    // Additional security headers for assets
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('X-Frame-Options', 'DENY');
    res.set('Referrer-Policy', 'no-referrer');
  }
  
  // Set noindex for API endpoints that shouldn't be indexed
  if (req.path.startsWith('/api/') && 
      (req.path.includes('/media/') || 
       req.path.includes('/admin/') ||
       req.path.includes('/internal/'))) {
    res.set('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
  }
  
  next();
};

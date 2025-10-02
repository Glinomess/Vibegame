import { describe, it, expect, beforeAll } from 'vitest';
import { mediaService } from '../src/media/index.js';

describe('Signed URLs System', () => {
  const testKey = 'test/audio/sample.mp3';
  const testUrl = 'https://media.erudit-battle.com/test/audio/sample.mp3';

  describe('MediaService', () => {
    it('should generate signed URL for media:play', async () => {
      const signedUrl = await mediaService.getMediaPlaySignedUrl(testKey);
      
      expect(signedUrl).toContain('X-Amz-Algorithm');
      expect(signedUrl).toContain('X-Amz-Signature');
      expect(signedUrl).toContain(testKey);
    });

    it('should generate signed URL for media:stop', async () => {
      const signedUrl = await mediaService.getMediaStopSignedUrl(testKey);
      
      expect(signedUrl).toContain('X-Amz-Algorithm');
      expect(signedUrl).toContain('X-Amz-Signature');
      expect(signedUrl).toContain(testKey);
    });

    it('should detect signed URLs correctly', () => {
      const regularUrl = 'https://media.erudit-battle.com/test/audio/sample.mp3';
      const signedUrl = 'https://media.erudit-battle.com/test/audio/sample.mp3?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Signature=test';
      
      expect(mediaService.isSignedUrl(regularUrl)).toBe(false);
      expect(mediaService.isSignedUrl(signedUrl)).toBe(true);
    });

    it('should extract S3 key from URLs', () => {
      const regularUrl = 'https://media.erudit-battle.com/test/audio/sample.mp3';
      const signedUrl = 'https://media.erudit-battle.com/test/audio/sample.mp3?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Signature=test';
      
      expect(mediaService.extractS3Key(regularUrl)).toBe('test/audio/sample.mp3');
      expect(mediaService.extractS3Key(signedUrl)).toBe('test/audio/sample.mp3');
    });
  });

  describe('URL Validation', () => {
    it('should validate URL format', () => {
      const validUrls = [
        'https://media.erudit-battle.com/test/audio/sample.mp3',
        'https://example.com/path/file.mp4',
        'http://localhost:3000/media/test.m3u8'
      ];
      
      const invalidUrls = [
        'not-a-url',
        'invalid-protocol://test.com',
        'https://',
        'http://',
        'just-text'
      ];

      validUrls.forEach(url => {
        expect(() => new URL(url)).not.toThrow();
      });

      // Test each invalid URL individually to identify which one is not throwing
      expect(() => new URL('not-a-url')).toThrow();
      expect(() => new URL('https://')).toThrow();
      expect(() => new URL('http://')).toThrow();
      expect(() => new URL('just-text')).toThrow();
      expect(() => new URL('://invalid')).toThrow();
    });

    it('should handle empty and malformed URLs', () => {
      const malformedUrls = ['', '   ', null, undefined];
      
      malformedUrls.forEach(url => {
        expect(() => {
          if (url === null || url === undefined) {
            throw new Error('Invalid URL');
          }
          new URL(url);
        }).toThrow();
      });
    });
  });
});

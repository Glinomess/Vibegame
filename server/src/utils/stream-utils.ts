import { createReadStream, createWriteStream, statSync, existsSync } from 'fs';
import { pipeline } from 'stream/promises';
import { join } from 'path';
import { FileCache } from './cache.js';

export class StreamUtils {
  /**
   * Read file using stream with caching
   */
  static async readFileStream(filePath: string, useCache: boolean = true): Promise<Buffer> {
    const cacheKey = FileCache.generateKey(filePath);
    
    // Check cache first
    if (useCache && FileCache.has(cacheKey)) {
      return FileCache.get(cacheKey)!;
    }

    // Read file using stream
    const chunks: Buffer[] = [];
    const stream = createReadStream(filePath);
    
    return new Promise((resolve, reject) => {
      stream.on('data', (chunk: Buffer) => {
        chunks.push(chunk);
      });
      
      stream.on('end', () => {
        const buffer = Buffer.concat(chunks);
        
        // Cache the result
        if (useCache) {
          FileCache.set(cacheKey, buffer);
        }
        
        resolve(buffer);
      });
      
      stream.on('error', (error) => {
        reject(error);
      });
    });
  }

  /**
   * Write file using stream
   */
  static async writeFileStream(filePath: string, data: Buffer): Promise<void> {
    const stream = createWriteStream(filePath);
    
    return new Promise((resolve, reject) => {
      stream.write(data, (error) => {
        if (error) {
          reject(error);
          return;
        }
        
        stream.end(() => {
          resolve();
        });
      });
    });
  }

  /**
   * Copy file using streams
   */
  static async copyFileStream(sourcePath: string, destPath: string): Promise<void> {
    const readStream = createReadStream(sourcePath);
    const writeStream = createWriteStream(destPath);
    
    await pipeline(readStream, writeStream);
  }

  /**
   * Get file metadata with caching
   */
  static getFileMetadata(filePath: string): { size: number; mtime: Date; contentType?: string } | null {
    if (!existsSync(filePath)) {
      return null;
    }

    const metadataKey = FileCache.generateMetadataKey(filePath);
    
    // Check cache first
    if (FileCache.has(metadataKey)) {
      return FileCache.getMetadata(metadataKey)!;
    }

    const stats = statSync(filePath);
    const metadata = {
      size: stats.size,
      mtime: stats.mtime,
      contentType: this.getContentType(filePath)
    };

    // Cache the metadata
    FileCache.setMetadata(metadataKey, metadata);
    
    return metadata;
  }

  /**
   * Get content type based on file extension
   */
  private static getContentType(filePath: string): string | undefined {
    const ext = filePath.split('.').pop()?.toLowerCase();
    
    const contentTypes: Record<string, string> = {
      'mp4': 'video/mp4',
      'webm': 'video/webm',
      'avi': 'video/x-msvideo',
      'mov': 'video/quicktime',
      'mp3': 'audio/mpeg',
      'wav': 'audio/wav',
      'aac': 'audio/aac',
      'm4a': 'audio/mp4',
      'jpg': 'image/jpeg',
      'jpeg': 'image/jpeg',
      'png': 'image/png',
      'gif': 'image/gif',
      'webp': 'image/webp',
      'svg': 'image/svg+xml'
    };

    return contentTypes[ext || ''];
  }

  /**
   * Read file with size limit using stream
   */
  static async readFileStreamWithLimit(
    filePath: string, 
    maxSize: number = 100 * 1024 * 1024 // 100MB default
  ): Promise<Buffer> {
    const metadata = this.getFileMetadata(filePath);
    
    if (metadata && metadata.size > maxSize) {
      throw new Error(`File size ${metadata.size} exceeds limit ${maxSize}`);
    }

    return this.readFileStream(filePath);
  }

  /**
   * Process file in chunks using stream
   */
  static async processFileInChunks<T>(
    filePath: string,
    processor: (chunk: Buffer) => T,
    chunkSize: number = 64 * 1024 // 64KB chunks
  ): Promise<T[]> {
    const results: T[] = [];
    const stream = createReadStream(filePath, { highWaterMark: chunkSize });
    
    return new Promise((resolve, reject) => {
      stream.on('data', (chunk: Buffer) => {
        try {
          const result = processor(chunk);
          results.push(result);
        } catch (error) {
          reject(error);
        }
      });
      
      stream.on('end', () => {
        resolve(results);
      });
      
      stream.on('error', (error) => {
        reject(error);
      });
    });
  }
}

export default StreamUtils;


import { config } from 'dotenv';
import { z } from 'zod';

// Load environment variables
config();

// Secrets validation schema - simplified for development
const secretsSchema = z.object({
  // Database - optional for development
  DATABASE_URL: z.string().optional().default('postgresql://erudit:erudit@localhost:5432/erudit'),
  
  // Redis - optional for development
  REDIS_URL: z.string().optional().default('redis://localhost:6379'),
  
  // AWS S3 - optional for development
  AWS_REGION: z.string().optional().default('us-east-1'),
  AWS_ACCESS_KEY_ID: z.string().optional().default('dev-key'),
  AWS_SECRET_ACCESS_KEY: z.string().optional().default('dev-secret'),
  S3_BUCKET_NAME: z.string().optional().default('erudit-battle-media'),
  
  // Server
  PORT: z.string().transform(Number).pipe(z.number().min(1).max(65535)).optional().default(3001),
  NODE_ENV: z.enum(['development', 'staging', 'production']).optional().default('development'),
  
  // CORS - optional for development
  CORS_ORIGIN: z.string().optional().default('http://localhost:5173'),
  
  // Security - generate defaults for development
  JWT_SECRET: z.string().optional().default('dev-jwt-secret-key-minimum-32-chars-for-development'),
  ENCRYPTION_KEY: z.string().optional().default('dev-32-character-encryption-key'),
  
  // Analytics - all optional
  SENTRY_DSN: z.string().url('Invalid SENTRY_DSN').optional(),
  SENTRY_ORG: z.string().optional(),
  SENTRY_PROJECT: z.string().optional(),
  SENTRY_AUTH_TOKEN: z.string().optional(),
  POSTHOG_KEY: z.string().optional(),
  POSTHOG_HOST: z.string().url('Invalid POSTHOG_HOST').optional(),
  
  // Privacy settings
  LOG_RETENTION_DAYS: z.string().transform(Number).pipe(z.number().min(1)).optional().default(30),
  USER_DATA_RETENTION_DAYS: z.string().transform(Number).pipe(z.number().min(1)).optional().default(365),
  ANONYMIZE_LOGS: z.string().transform(val => val === 'true').optional().default(true),
  
  // Media - optional for development
  MEDIA_BASE_URL: z.string().optional().default('http://localhost:3001/media'),
  MAX_FILE_SIZE: z.string().transform(Number).pipe(z.number().min(1)).optional().default(104857600),
  TEMP_DIR: z.string().optional().default('./temp'),
  MEDIA_DIR: z.string().optional().default('./media'),
  
  // FFmpeg - optional
  FFMPEG_PATH: z.string().optional(),
  FFPROBE_PATH: z.string().optional(),
  
  // HLS
  HLS_SEGMENT_DURATION: z.string().transform(Number).pipe(z.number().min(1)).optional(),
  HLS_PLAYLIST_SIZE: z.string().transform(Number).pipe(z.number().min(0)).optional(),
  
  // Feature Flags
  FEATURE_MEDIA_ROUNDS: z.string().transform(val => val === 'true').optional(),
  FEATURE_ANALYTICS: z.string().transform(val => val === 'true').optional(),
  FEATURE_SENTRY: z.string().transform(val => val === 'true').optional(),
});

// Secrets manager class
export class SecretsManager {
  private static instance: SecretsManager;
  private secrets: z.infer<typeof secretsSchema>;
  private isInitialized = false;

  private constructor() {
    this.secrets = this.loadSecrets();
  }

  public static getInstance(): SecretsManager {
    if (!SecretsManager.instance) {
      SecretsManager.instance = new SecretsManager();
    }
    return SecretsManager.instance;
  }

  private loadSecrets(): z.infer<typeof secretsSchema> {
    try {
      // Use all environment variables, schema will provide defaults for missing ones
      const rawSecrets = process.env;

      const validatedSecrets = secretsSchema.parse(rawSecrets);
      this.isInitialized = true;
      
      console.log('✅ Secrets loaded and validated successfully');
      return validatedSecrets;
    } catch (error) {
      if (error instanceof z.ZodError) {
        console.error('❌ Secrets validation failed:');
        if (error.issues && Array.isArray(error.issues)) {
          error.issues.forEach((err: any) => {
            console.error(`  - ${err.path.join('.')}: ${err.message}`);
          });
        } else {
          console.error('  - Unknown validation error');
        }
        throw new Error('Invalid secrets configuration');
      }
      throw error;
    }
  }

  public getSecret<K extends keyof z.infer<typeof secretsSchema>>(key: K): z.infer<typeof secretsSchema>[K] {
    if (!this.isInitialized) {
      throw new Error('Secrets manager not initialized');
    }
    return this.secrets[key];
  }

  public getAllSecrets(): z.infer<typeof secretsSchema> {
    if (!this.isInitialized) {
      throw new Error('Secrets manager not initialized');
    }
    return { ...this.secrets };
  }

  public isProduction(): boolean {
    return this.getSecret('NODE_ENV') === 'production';
  }

  public isDevelopment(): boolean {
    return this.getSecret('NODE_ENV') === 'development';
  }

  public isStaging(): boolean {
    return this.getSecret('NODE_ENV') === 'staging';
  }

  // Security: Mask sensitive values for logging
  public getMaskedSecrets(): Record<string, string> {
    const masked = { ...this.secrets };
    
    // Mask sensitive fields
    const sensitiveFields = [
      'DATABASE_URL',
      'AWS_ACCESS_KEY_ID',
      'AWS_SECRET_ACCESS_KEY',
      'JWT_SECRET',
      'ENCRYPTION_KEY',
      'SENTRY_AUTH_TOKEN',
      'POSTHOG_KEY',
    ];

    sensitiveFields.forEach(field => {
      if (field in masked) {
        const value = masked[field as keyof typeof masked];
        if (typeof value === 'string' && value.length > 8) {
          (masked as any)[field] = value.substring(0, 4) + '***' + value.substring(value.length - 4);
        } else {
          (masked as any)[field] = '***';
        }
      }
    });

    return masked as Record<string, any>;
  }

  // Validate secrets on startup
  public validateSecrets(): boolean {
    try {
      this.loadSecrets();
      return true;
    } catch (error) {
      console.error('Secrets validation failed:', error);
      return false;
    }
  }

  // Generate secure random secrets for development
  public generateDevelopmentSecrets(): Record<string, string> {
    const crypto = require('crypto');
    
    return {
      JWT_SECRET: crypto.randomBytes(64).toString('hex'),
      ENCRYPTION_KEY: crypto.randomBytes(32).toString('hex'),
      DATABASE_URL: 'postgresql://erudit:erudit@localhost:5432/erudit_dev',
      REDIS_URL: 'redis://localhost:6379',
      AWS_REGION: 'us-east-1',
      AWS_ACCESS_KEY_ID: 'your_access_key_here',
      AWS_SECRET_ACCESS_KEY: 'your_secret_key_here',
      S3_BUCKET_NAME: 'erudit-battle-dev',
      CORS_ORIGIN: 'http://localhost:5173',
      MEDIA_BASE_URL: 'http://localhost:3001/media',
    };
  }
}

// Export singleton instance
export const secrets = SecretsManager.getInstance();

// Export individual secret getters for convenience
export const getSecret = <K extends keyof z.infer<typeof secretsSchema>>(key: K) => secrets.getSecret(key);
export const getAllSecrets = () => secrets.getAllSecrets();
export const isProduction = () => secrets.isProduction();
export const isDevelopment = () => secrets.isDevelopment();
export const isStaging = () => secrets.isStaging();

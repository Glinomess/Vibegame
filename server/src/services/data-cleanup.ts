import { DataDeletionService } from '../middleware/privacy.js';
import { secrets } from '../config/secrets.js';

/**
 * Data Cleanup Service
 * 
 * This service handles automatic cleanup of expired data according to GDPR
 * and privacy requirements. It runs on a schedule to ensure compliance.
 */

export class DataCleanupService {
  private static instance: DataCleanupService;
  private cleanupInterval: NodeJS.Timeout | null = null;
  private isRunning = false;

  private constructor() {}

  public static getInstance(): DataCleanupService {
    if (!DataCleanupService.instance) {
      DataCleanupService.instance = new DataCleanupService();
    }
    return DataCleanupService.instance;
  }

  /**
   * Start the cleanup service
   * Runs cleanup every 24 hours
   */
  public start(): void {
    if (this.isRunning) {
      console.log('Data cleanup service is already running');
      return;
    }

    console.log('Starting data cleanup service...');
    
    // Run cleanup immediately
    this.runCleanup();
    
    // Schedule cleanup every 24 hours
    this.cleanupInterval = setInterval(() => {
      this.runCleanup();
    }, 24 * 60 * 60 * 1000); // 24 hours

    this.isRunning = true;
    console.log('Data cleanup service started - running every 24 hours');
  }

  /**
   * Stop the cleanup service
   */
  public stop(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    this.isRunning = false;
    console.log('Data cleanup service stopped');
  }

  /**
   * Run the cleanup process
   */
  private async runCleanup(): Promise<void> {
    try {
      console.log('Starting scheduled data cleanup...');
      const startTime = Date.now();
      
      const result = await DataDeletionService.cleanupExpiredData();
      
      const duration = Date.now() - startTime;
      
      if (result.success) {
        console.log(`✅ Data cleanup completed successfully in ${duration}ms`);
        console.log(`   Deleted ${result.deletedRecords} expired records`);
      } else {
        console.error('❌ Data cleanup failed');
      }
    } catch (error) {
      console.error('Error during data cleanup:', error);
    }
  }

  /**
   * Run cleanup manually (for testing or immediate execution)
   */
  public async runManualCleanup(): Promise<{ success: boolean; deletedRecords: number }> {
    console.log('Running manual data cleanup...');
    return await DataDeletionService.cleanupExpiredData();
  }

  /**
   * Get cleanup service status
   */
  public getStatus(): { isRunning: boolean; nextCleanup?: Date } {
    return {
      isRunning: this.isRunning,
      nextCleanup: this.cleanupInterval ? new Date(Date.now() + 24 * 60 * 60 * 1000) : undefined
    };
  }

  /**
   * Get retention periods
   */
  public getRetentionPeriods(): Record<string, number> {
    return {
      LOGS: secrets.getSecret('LOG_RETENTION_DAYS') || 30,
      USER_DATA: secrets.getSecret('USER_DATA_RETENTION_DAYS') || 365,
      ANALYTICS: 90,
      SESSIONS: 7,
      MEDIA_METADATA: 180,
    };
  }
}

// Export singleton instance
export const dataCleanupService = DataCleanupService.getInstance();

// Auto-start cleanup service in production
if (secrets.isProduction()) {
  dataCleanupService.start();
}

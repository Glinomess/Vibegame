import { Request, Response, NextFunction } from 'express';
import { prisma } from '../prisma.js';
import { secrets } from '../config/secrets.js';

// GDPR compliance middleware and utilities

// Data retention periods (in days)
const RETENTION_PERIODS = {
  LOGS: secrets.getSecret('LOG_RETENTION_DAYS') || 30,
  USER_DATA: secrets.getSecret('USER_DATA_RETENTION_DAYS') || 365,
  ANALYTICS: 90,
  SESSIONS: 7,
  MEDIA_METADATA: 180,
};

// Privacy policy content
export const PRIVACY_POLICY = {
  version: '1.0',
  lastUpdated: new Date().toISOString(),
  content: `
# Privacy Policy - Erudit Battle

## Data Collection
We collect the following types of data:
- Game participation data (scores, answers, team information)
- Technical data (IP addresses, user agents, connection logs)
- Media content (user-uploaded files with proper licensing)
- Analytics data (usage patterns, performance metrics)

## Data Usage
Your data is used to:
- Provide game functionality and scoring
- Improve user experience and game features
- Ensure security and prevent abuse
- Comply with legal obligations

## Data Retention
- Game data: Retained for ${RETENTION_PERIODS.USER_DATA} days
- Logs: Retained for ${RETENTION_PERIODS.LOGS} days
- Analytics: Retained for ${RETENTION_PERIODS.ANALYTICS} days
- Media: Retained according to license terms

## Your Rights
- Right to access your data
- Right to rectification
- Right to erasure (right to be forgotten)
- Right to data portability
- Right to object to processing
- Right to restrict processing

## Contact
For privacy-related requests, contact: privacy@erudit-battle.com
`,
};

// Anonymize IP address for logging
export const anonymizeIP = (ip: string): string => {
  if (!ip) return 'unknown';
  
  // IPv4 anonymization - remove last octet
  if (ip.includes('.')) {
    const parts = ip.split('.');
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.${parts[2]}.xxx`;
    }
  }
  
  // IPv6 anonymization - remove last 4 groups
  if (ip.includes(':')) {
    const parts = ip.split(':');
    if (parts.length >= 4) {
      return parts.slice(0, -4).join(':') + ':xxxx:xxxx:xxxx:xxxx';
    }
  }
  
  return 'anonymized';
};

// Anonymize user data for logging
export const anonymizeUserData = (data: any): any => {
  if (!data || typeof data !== 'object') return data;
  
  const anonymized = { ...data };
  
  // Remove or anonymize sensitive fields
  const sensitiveFields = [
    'email', 'phone', 'address', 'realName', 'fullName',
    'ip', 'ipAddress', 'userAgent', 'sessionId'
  ];
  
  sensitiveFields.forEach(field => {
    if (field in anonymized) {
      if (field === 'ip' || field === 'ipAddress') {
        anonymized[field] = anonymizeIP(anonymized[field]);
      } else {
        anonymized[field] = '[ANONYMIZED]';
      }
    }
  });
  
  return anonymized;
};

// Privacy-aware logging middleware
export const privacyLogging = (req: Request, res: Response, next: NextFunction) => {
  const shouldAnonymize = secrets.getSecret('ANONYMIZE_LOGS') === true;
  
  if (shouldAnonymize) {
    // Store original data for processing
    const originalBody = req.body;
    const originalQuery = req.query;
    const originalParams = req.params;
    
    // Anonymize sensitive data
    req.body = anonymizeUserData(originalBody);
    req.query = anonymizeUserData(originalQuery);
    req.params = anonymizeUserData(originalParams);
    
    // Anonymize IP
    (req as any).ip = anonymizeIP(req.ip || '');
  }
  
  next();
};

// Data deletion service
export class DataDeletionService {
  // Delete user data by user ID
  static async deleteUserData(userId: string): Promise<{ success: boolean; deletedRecords: number }> {
    try {
      let deletedRecords = 0;
      
      // Delete user-related data from all tables
      const deletePromises = [
        // Delete user sessions
        prisma.session.deleteMany({ where: { userId } }).then((result: any) => {
          deletedRecords += result.count;
        }),
        
        // Delete user analytics events
        prisma.analyticsEvent.deleteMany({ where: { userId } }).then((result: any) => {
          deletedRecords += result.count;
        }),
        
        // Delete user media uploads
        prisma.mediaAsset.deleteMany({ where: { uploadedBy: userId } }).then((result: any) => {
          deletedRecords += result.count;
        }),
        
        // Delete user game participation
        prisma.participant.deleteMany({ where: { userId } }).then((result: any) => {
          deletedRecords += result.count;
        }),
        
        // Delete user teams
        prisma.team.deleteMany({ where: { createdBy: userId } }).then((result: any) => {
          deletedRecords += result.count;
        }),
        
        // Delete user rooms
        prisma.room.deleteMany({ where: { createdBy: userId } }).then((result: any) => {
          deletedRecords += result.count;
        }),
      ];
      
      await Promise.all(deletePromises);
      
      // Log the deletion
      console.log(`User data deleted for user ${userId}: ${deletedRecords} records`);
      
      return { success: true, deletedRecords };
    } catch (error) {
      console.error('Error deleting user data:', error);
      return { success: false, deletedRecords: 0 };
    }
  }
  
  // Delete room data by room ID
  static async deleteRoomData(roomId: string): Promise<{ success: boolean; deletedRecords: number }> {
    try {
      let deletedRecords = 0;
      
      const deletePromises = [
        // Delete room participants
        prisma.participant.deleteMany({ where: { roomId } }).then(result => {
          deletedRecords += result.count;
        }),
        
        // Delete room teams
        prisma.team.deleteMany({ where: { roomId } }).then(result => {
          deletedRecords += result.count;
        }),
        
        // Delete room rounds
        prisma.round.deleteMany({ where: { roomId } }).then(result => {
          deletedRecords += result.count;
        }),
        
        // Delete room analytics
        prisma.analyticsEvent.deleteMany({ where: { roomId } }).then(result => {
          deletedRecords += result.count;
        }),
        
        // Delete the room itself
        prisma.room.delete({ where: { id: roomId } }).then(() => {
          deletedRecords += 1;
        }),
      ];
      
      await Promise.all(deletePromises);
      
      console.log(`Room data deleted for room ${roomId}: ${deletedRecords} records`);
      
      return { success: true, deletedRecords };
    } catch (error) {
      console.error('Error deleting room data:', error);
      return { success: false, deletedRecords: 0 };
    }
  }
  
  // Clean up expired data
  static async cleanupExpiredData(): Promise<{ success: boolean; deletedRecords: number }> {
    try {
      const now = new Date();
      let totalDeleted = 0;
      
      // Clean up old logs
      const logCutoff = new Date(now.getTime() - (RETENTION_PERIODS.LOGS as number) * 24 * 60 * 60 * 1000);
      const deletedLogs = await prisma.analyticsEvent.deleteMany({
        where: {
          type: { in: ['error', 'warning', 'info'] },
          createdAt: { lt: logCutoff }
        }
      });
      totalDeleted += deletedLogs.count;
      
      // Clean up old sessions
      const sessionCutoff = new Date(now.getTime() - RETENTION_PERIODS.SESSIONS * 24 * 60 * 60 * 1000);
      const deletedSessions = await prisma.session.deleteMany({
        where: { createdAt: { lt: sessionCutoff } }
      });
      totalDeleted += deletedSessions.count;
      
      // Clean up old analytics
      const analyticsCutoff = new Date(now.getTime() - RETENTION_PERIODS.ANALYTICS * 24 * 60 * 60 * 1000);
      const deletedAnalytics = await prisma.analyticsEvent.deleteMany({
        where: { createdAt: { lt: analyticsCutoff } }
      });
      totalDeleted += deletedAnalytics.count;
      
      console.log(`Cleanup completed: ${totalDeleted} expired records deleted`);
      
      return { success: true, deletedRecords: totalDeleted };
    } catch (error) {
      console.error('Error during cleanup:', error);
      return { success: false, deletedRecords: 0 };
    }
  }
}

// GDPR compliance middleware
export const gdprCompliance = (req: Request, res: Response, next: NextFunction) => {
  // Add privacy headers
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  
  // Add data retention information
  res.setHeader('X-Data-Retention-Logs', RETENTION_PERIODS.LOGS.toString());
  res.setHeader('X-Data-Retention-User', RETENTION_PERIODS.USER_DATA.toString());
  
  next();
};

// Privacy policy endpoint
export const getPrivacyPolicy = (req: Request, res: Response) => {
  res.json({
    ...PRIVACY_POLICY,
    retentionPeriods: RETENTION_PERIODS,
    contactEmail: 'privacy@erudit-battle.com',
  });
};

// Data deletion request endpoint
export const requestDataDeletion = async (req: Request, res: Response) => {
  try {
    const { userId, roomId, reason } = req.body;
    
    if (!userId && !roomId) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'Either userId or roomId must be provided'
      });
    }
    
    let result;
    if (userId) {
      result = await DataDeletionService.deleteUserData(userId);
    } else {
      result = await DataDeletionService.deleteRoomData(roomId);
    }
    
    if (result.success) {
      res.json({
        success: true,
        message: 'Data deletion completed',
        deletedRecords: result.deletedRecords,
        timestamp: new Date().toISOString()
      });
    } else {
      res.status(500).json({
        error: 'Data deletion failed',
        message: 'An error occurred during data deletion'
      });
    }
  } catch (error) {
    console.error('Data deletion request error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'An error occurred processing the deletion request'
    });
  }
};

// Data export endpoint (for data portability)
export const exportUserData = async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    
    if (!userId) {
      return res.status(400).json({
        error: 'Missing userId',
        message: 'User ID is required for data export'
      });
    }
    
    // Collect all user data
    const userData = {
      user: await prisma.user.findUnique({ where: { id: userId } }),
      sessions: await prisma.session.findMany({ where: { userId } }),
      participants: await prisma.participant.findMany({ where: { userId } }),
      teams: await prisma.team.findMany({ where: { createdBy: userId } }),
      rooms: await prisma.room.findMany({ where: { createdBy: userId } }),
      mediaAssets: await prisma.mediaAsset.findMany({ where: { uploadedBy: userId } }),
      analyticsEvents: await prisma.analyticsEvent.findMany({ where: { userId } }),
      exportDate: new Date().toISOString(),
      format: 'JSON',
      version: '1.0'
    };
    
    res.json(userData);
  } catch (error) {
    console.error('Data export error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'An error occurred during data export'
    });
  }
};

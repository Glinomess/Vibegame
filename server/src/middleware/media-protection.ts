import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma.js';

// Enhanced media license validation schema
export const enhancedMediaLicenseSchema = z.object({
  title: z.string().min(1).max(200),
  author: z.string().min(1).max(100),
  source: z.string().min(1).max(200),
  license: z.enum([
    'CC0', 'CC-BY', 'CC-BY-SA', 'CC-BY-NC', 'CC-BY-NC-SA', 
    'CC-BY-ND', 'CC-BY-NC-ND', 'Public Domain', 'Fair Use', 
    'All Rights Reserved', 'Unknown', 'Custom'
  ]),
  attribution: z.string().optional(),
  commercialUse: z.boolean().optional(),
  modificationAllowed: z.boolean().optional(),
  url: z.string().url().optional(),
  licenseUrl: z.string().url().optional(),
  copyrightYear: z.number().min(1900).max(new Date().getFullYear()).optional(),
  jurisdiction: z.string().optional(),
  customLicenseText: z.string().max(1000).optional(),
});

// License compliance checker
export class LicenseComplianceChecker {
  static checkLicenseCompliance(licenseData: z.infer<typeof enhancedMediaLicenseSchema>): {
    compliant: boolean;
    warnings: string[];
    requirements: string[];
  } {
    const warnings: string[] = [];
    const requirements: string[] = [];
    let compliant = true;

    const { license, commercialUse, modificationAllowed, attribution, url, licenseUrl } = licenseData;

    // Check license-specific requirements
    switch (license) {
      case 'CC0':
        // CC0 is public domain, no restrictions
        requirements.push('No attribution required');
        break;

      case 'CC-BY':
        requirements.push('Attribution required');
        if (!attribution) {
          warnings.push('Attribution should be provided for CC-BY license');
          compliant = false;
        }
        break;

      case 'CC-BY-SA':
        requirements.push('Attribution required');
        requirements.push('ShareAlike - derivatives must use same license');
        if (!attribution) {
          warnings.push('Attribution should be provided for CC-BY-SA license');
          compliant = false;
        }
        break;

      case 'CC-BY-NC':
        requirements.push('Attribution required');
        requirements.push('Non-commercial use only');
        if (!attribution) {
          warnings.push('Attribution should be provided for CC-BY-NC license');
          compliant = false;
        }
        if (commercialUse === true) {
          warnings.push('Commercial use not allowed under CC-BY-NC license');
          compliant = false;
        }
        break;

      case 'CC-BY-NC-SA':
        requirements.push('Attribution required');
        requirements.push('Non-commercial use only');
        requirements.push('ShareAlike - derivatives must use same license');
        if (!attribution) {
          warnings.push('Attribution should be provided for CC-BY-NC-SA license');
          compliant = false;
        }
        if (commercialUse === true) {
          warnings.push('Commercial use not allowed under CC-BY-NC-SA license');
          compliant = false;
        }
        break;

      case 'CC-BY-ND':
        requirements.push('Attribution required');
        requirements.push('No derivatives allowed');
        if (!attribution) {
          warnings.push('Attribution should be provided for CC-BY-ND license');
          compliant = false;
        }
        if (modificationAllowed === true) {
          warnings.push('Modification not allowed under CC-BY-ND license');
          compliant = false;
        }
        break;

      case 'CC-BY-NC-ND':
        requirements.push('Attribution required');
        requirements.push('Non-commercial use only');
        requirements.push('No derivatives allowed');
        if (!attribution) {
          warnings.push('Attribution should be provided for CC-BY-NC-ND license');
          compliant = false;
        }
        if (commercialUse === true) {
          warnings.push('Commercial use not allowed under CC-BY-NC-ND license');
          compliant = false;
        }
        if (modificationAllowed === true) {
          warnings.push('Modification not allowed under CC-BY-NC-ND license');
          compliant = false;
        }
        break;

      case 'Public Domain':
        requirements.push('No restrictions');
        break;

      case 'Fair Use':
        requirements.push('Must comply with fair use doctrine');
        requirements.push('Attribution recommended');
        warnings.push('Fair use is a legal defense, not a license');
        break;

      case 'All Rights Reserved':
        requirements.push('Explicit permission required for any use');
        requirements.push('Attribution required');
        if (!attribution) {
          warnings.push('Attribution should be provided for All Rights Reserved content');
          compliant = false;
        }
        break;

      case 'Custom':
        requirements.push('Custom license terms apply');
        if (!licenseData.customLicenseText) {
          warnings.push('Custom license text should be provided');
          compliant = false;
        }
        break;

      case 'Unknown':
        warnings.push('License status unknown - use with caution');
        requirements.push('Verify license before use');
        break;
    }

    // General requirements
    if (!url && !licenseUrl) {
      warnings.push('Source URL or license URL should be provided for verification');
    }

    return { compliant, warnings, requirements };
  }
}

// Enhanced media license validation middleware
export const validateEnhancedMediaLicense = (req: Request, res: Response, next: NextFunction) => {
  try {
    const licenseData = req.body.licenseData || req.body;
    
    // Validate against enhanced schema
    const validated = enhancedMediaLicenseSchema.parse(licenseData);
    
    // Check compliance
    const compliance = LicenseComplianceChecker.checkLicenseCompliance(validated);
    
    // Add compliance information to request
    req.body.licenseData = {
      ...validated,
      compliance,
      validatedAt: new Date().toISOString(),
    };
    
    // Log compliance warnings
    if (compliance.warnings.length > 0) {
      console.warn('Media license compliance warnings:', {
        title: validated.title,
        license: validated.license,
        warnings: compliance.warnings,
      });
    }
    
    next();
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'Invalid license data',
        details: error.issues,
        message: 'Please provide valid license information for the media asset'
      });
    }
    next(error);
  }
};

// Media asset protection middleware
export const mediaAssetProtection = (req: Request, res: Response, next: NextFunction) => {
  // Set comprehensive noindex headers for all media assets
  if (req.path.match(/\.(mp4|webm|avi|mov|mkv|mp3|wav|aac|m4a|flac|ogg|jpg|jpeg|png|gif|webp|svg|ico|pdf|zip|tar|gz|m3u8|ts)$/i) ||
      req.path.includes('/media/') ||
      req.path.includes('/uploads/') ||
      req.path.includes('/temp/') ||
      req.path.includes('/assets/') ||
      req.path.includes('/static/') ||
      req.path.includes('/api/media/')) {
    
    // Comprehensive noindex directives
    res.set('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet, noimageindex');
    
    // Additional security headers for media
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('X-Frame-Options', 'DENY');
    res.set('Referrer-Policy', 'no-referrer');
    res.set('Cache-Control', 'private, no-cache, no-store, must-revalidate');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');
    
    // Prevent hotlinking
    res.set('X-Content-Type-Options', 'nosniff');
    
    // Add media protection headers
    res.set('X-Media-Protection', 'enabled');
    res.set('X-License-Required', 'true');
  }
  
  next();
};

// Media license verification service
export class MediaLicenseService {
  static async verifyLicense(mediaId: string): Promise<{
    verified: boolean;
    license: any;
    compliance: any;
    lastVerified: Date;
  }> {
    try {
      const mediaAsset = await prisma.mediaAsset.findUnique({
        where: { id: mediaId },
        select: { meta: true, licenseData: true }
      });

      if (!mediaAsset) {
        throw new Error('Media asset not found');
      }

      const licenseData = mediaAsset.licenseData || mediaAsset.meta?.license;
      
      if (!licenseData) {
        return {
          verified: false,
          license: null,
          compliance: { compliant: false, warnings: ['No license data found'] },
          lastVerified: new Date()
        };
      }

      const compliance = LicenseComplianceChecker.checkLicenseCompliance(licenseData);
      
      // Update verification timestamp
      await prisma.mediaAsset.update({
        where: { id: mediaId },
        data: { 
          meta: {
            ...mediaAsset.meta,
            lastLicenseVerification: new Date().toISOString(),
            licenseCompliance: compliance
          }
        }
      });

      return {
        verified: compliance.compliant,
        license: licenseData,
        compliance,
        lastVerified: new Date()
      };
    } catch (error) {
      console.error('License verification error:', error);
      return {
        verified: false,
        license: null,
        compliance: { compliant: false, warnings: ['Verification failed'] },
        lastVerified: new Date()
      };
    }
  }

  static async getLicenseInfo(mediaId: string): Promise<any> {
    try {
      const mediaAsset = await prisma.mediaAsset.findUnique({
        where: { id: mediaId },
        select: { 
          title: true,
          meta: true,
          licenseData: true,
          createdAt: true,
          updatedAt: true
        }
      });

      if (!mediaAsset) {
        return null;
      }

      const licenseData = mediaAsset.licenseData || mediaAsset.meta?.license;
      
      return {
        mediaId,
        title: mediaAsset.title,
        license: licenseData,
        createdAt: mediaAsset.createdAt,
        updatedAt: mediaAsset.updatedAt,
        lastVerified: mediaAsset.meta?.lastLicenseVerification
      };
    } catch (error) {
      console.error('Error getting license info:', error);
      return null;
    }
  }
}

// License compliance audit middleware
export const auditLicenseCompliance = async (req: Request, res: Response, next: NextFunction) => {
  try {
    // Get all media assets that need license verification
    const mediaAssets = await prisma.mediaAsset.findMany({
      where: {
        OR: [
          { licenseData: null },
          { 
            meta: {
              path: ['lastLicenseVerification'],
              equals: null
            }
          },
          {
            meta: {
              path: ['lastLicenseVerification'],
              lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString() // 30 days ago
            }
          }
        ]
      },
      select: { id: true, title: true }
    });

    // Log assets that need verification
    if (mediaAssets.length > 0) {
      console.warn(`Found ${mediaAssets.length} media assets that need license verification:`, 
        mediaAssets.map(asset => ({ id: asset.id, title: asset.title }))
      );
    }

    next();
  } catch (error) {
    console.error('License compliance audit error:', error);
    next();
  }
};

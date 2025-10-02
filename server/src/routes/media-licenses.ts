import { Router } from 'express';
import { MediaLicenseService, validateEnhancedMediaLicense } from '../middleware/media-protection.js';
import { authRateLimit, strictRateLimit } from '../middleware/rate-limit.js';
import { prisma } from '../prisma.js';

const router: Router = Router();

// Verify license for a specific media asset
router.get('/verify/:mediaId', authRateLimit, async (req, res) => {
  try {
    const { mediaId } = req.params;
    
    if (!mediaId) {
      return res.status(400).json({
        error: 'Missing mediaId',
        message: 'Media ID is required for license verification'
      });
    }

    const verification = await MediaLicenseService.verifyLicense(mediaId);
    
    res.json({
      success: true,
      data: verification,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('License verification error:', error);
    res.status(500).json({
      error: 'License verification failed',
      message: 'An error occurred during license verification'
    });
  }
});

// Get license information for a media asset
router.get('/info/:mediaId', authRateLimit, async (req, res) => {
  try {
    const { mediaId } = req.params;
    
    if (!mediaId) {
      return res.status(400).json({
        error: 'Missing mediaId',
        message: 'Media ID is required'
      });
    }

    const licenseInfo = await MediaLicenseService.getLicenseInfo(mediaId);
    
    if (!licenseInfo) {
      return res.status(404).json({
        error: 'Media asset not found',
        message: 'No media asset found with the specified ID'
      });
    }

    res.json({
      success: true,
      data: licenseInfo,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('License info error:', error);
    res.status(500).json({
      error: 'Failed to get license info',
      message: 'An error occurred while retrieving license information'
    });
  }
});

// Update license information for a media asset
router.put('/update/:mediaId', strictRateLimit, validateEnhancedMediaLicense, async (req, res) => {
  try {
    const { mediaId } = req.params;
    const licenseData = req.body.licenseData;
    
    if (!mediaId) {
      return res.status(400).json({
        error: 'Missing mediaId',
        message: 'Media ID is required'
      });
    }

    // Update the media asset with new license data
    const updatedAsset = await prisma.mediaAsset.update({
      where: { id: mediaId },
      data: {
        licenseData: licenseData,
        meta: {
          license: licenseData,
          lastLicenseUpdate: new Date().toISOString(),
          licenseCompliance: licenseData.compliance
        }
      },
      select: {
        id: true,
        title: true,
        licenseData: true,
        meta: true,
        updatedAt: true
      }
    });

    res.json({
      success: true,
      message: 'License information updated successfully',
      data: updatedAsset,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('License update error:', error);
    res.status(500).json({
      error: 'Failed to update license',
      message: 'An error occurred while updating license information'
    });
  }
});

// Get all media assets with license compliance issues
router.get('/compliance/issues', strictRateLimit, async (req, res) => {
  try {
    const { limit = 50, offset = 0 } = req.query;
    
    const mediaAssets = await prisma.mediaAsset.findMany({
      where: {
        OR: [
          { licenseData: null },
          { 
            meta: {
              path: ['licenseCompliance', 'compliant'],
              equals: false
            }
          }
        ]
      },
      select: {
        id: true,
        title: true,
        licenseData: true,
        meta: true,
        createdAt: true,
        updatedAt: true
      },
      take: parseInt(limit as string),
      skip: parseInt(offset as string),
      orderBy: { updatedAt: 'desc' }
    });

    res.json({
      success: true,
      data: mediaAssets,
      count: mediaAssets.length,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Compliance issues error:', error);
    res.status(500).json({
      error: 'Failed to get compliance issues',
      message: 'An error occurred while retrieving compliance issues'
    });
  }
});

// License compliance statistics
router.get('/compliance/stats', authRateLimit, async (req, res) => {
  try {
    const totalAssets = await prisma.mediaAsset.count();
    const assetsWithLicenses = await prisma.mediaAsset.count({
      where: { licenseData: { not: null } }
    });
    const compliantAssets = await prisma.mediaAsset.count({
      where: {
        meta: {
          path: ['licenseCompliance', 'compliant'],
          equals: true
        }
      }
    });
    const nonCompliantAssets = await prisma.mediaAsset.count({
      where: {
        meta: {
          path: ['licenseCompliance', 'compliant'],
          equals: false
        }
      }
    });

    const stats = {
      total: totalAssets,
      withLicenses: assetsWithLicenses,
      compliant: compliantAssets,
      nonCompliant: nonCompliantAssets,
      complianceRate: totalAssets > 0 ? Math.round((compliantAssets / totalAssets) * 100) : 0,
      licenseCoverage: totalAssets > 0 ? Math.round((assetsWithLicenses / totalAssets) * 100) : 0
    };

    res.json({
      success: true,
      data: stats,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Compliance stats error:', error);
    res.status(500).json({
      error: 'Failed to get compliance statistics',
      message: 'An error occurred while retrieving compliance statistics'
    });
  }
});

export default router;

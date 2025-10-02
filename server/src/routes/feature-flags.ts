import { Router } from 'express';
import { z } from 'zod';

const router: Router = Router();

// Feature flags schema
const FeatureFlagsSchema = z.object({
  mediaRounds: z.boolean().optional(),
  geoMap: z.boolean().optional(),
  melodyRound: z.boolean().optional(),
  sceneRound: z.boolean().optional(),
  analytics: z.boolean().optional(),
  sentry: z.boolean().optional(),
  newUI: z.boolean().optional(),
  experimentalFeatures: z.boolean().optional(),
  // Canary-specific flags
  canaryMediaRounds: z.boolean().optional(),
  canaryUserTesting: z.boolean().optional(),
  canaryFeedbackCollection: z.boolean().optional(),
  canaryMetricsCollection: z.boolean().optional(),
  // Media round specific flags
  mediaRoundVideo: z.boolean().optional(),
  mediaRoundAudio: z.boolean().optional(),
  mediaRoundHLS: z.boolean().optional(),
  mediaRoundSynchronization: z.boolean().optional(),
});

// In-memory storage for feature flags (in production, use Redis or database)
let featureFlags: Record<string, any> = {};

// Get current feature flags
router.get('/', (req, res) => {
  try {
    const env = process.env.NODE_ENV || 'development';
    
    // Default flags based on environment
    const defaultFlags = {
      development: {
        mediaRounds: true,
        geoMap: true,
        melodyRound: true,
        sceneRound: true,
        analytics: true,
        sentry: false,
        newUI: true,
        experimentalFeatures: true,
        canaryMediaRounds: true,
        canaryUserTesting: true,
        canaryFeedbackCollection: true,
        canaryMetricsCollection: true,
        mediaRoundVideo: true,
        mediaRoundAudio: true,
        mediaRoundHLS: true,
        mediaRoundSynchronization: true,
      },
      staging: {
        mediaRounds: true,
        geoMap: true,
        melodyRound: true,
        sceneRound: true,
        analytics: true,
        sentry: true,
        newUI: true,
        experimentalFeatures: false,
        canaryMediaRounds: true,
        canaryUserTesting: true,
        canaryFeedbackCollection: true,
        canaryMetricsCollection: true,
        mediaRoundVideo: true,
        mediaRoundAudio: true,
        mediaRoundHLS: true,
        mediaRoundSynchronization: true,
      },
      canary: {
        mediaRounds: true, // Enabled for canary testing
        geoMap: true,
        melodyRound: true,
        sceneRound: true,
        analytics: true,
        sentry: true,
        newUI: true,
        experimentalFeatures: true,
        canaryMediaRounds: true,
        canaryUserTesting: true,
        canaryFeedbackCollection: true,
        canaryMetricsCollection: true,
        mediaRoundVideo: true,
        mediaRoundAudio: true,
        mediaRoundHLS: true,
        mediaRoundSynchronization: true,
      },
      production: {
        mediaRounds: false, // Initially disabled
        geoMap: false, // Initially disabled
        melodyRound: false, // Initially disabled
        sceneRound: false, // Initially disabled
        analytics: true,
        sentry: true,
        newUI: false,
        experimentalFeatures: false,
        canaryMediaRounds: false,
        canaryUserTesting: false,
        canaryFeedbackCollection: false,
        canaryMetricsCollection: false,
        mediaRoundVideo: false,
        mediaRoundAudio: false,
        mediaRoundHLS: false,
        mediaRoundSynchronization: false,
      },
    };

    const flags = {
      ...defaultFlags[env as keyof typeof defaultFlags],
      ...featureFlags,
    };

    res.json(flags);
  } catch (error) {
    console.error('Error getting feature flags:', error);
    res.status(500).json({ error: 'Failed to get feature flags' });
  }
});

// Update feature flags (admin only)
router.put('/', (req, res) => {
  try {
    // In production, add authentication middleware here
    // const { isAdmin } = req.user;
    // if (!isAdmin) {
    //   return res.status(403).json({ error: 'Admin access required' });
    // }

    const validatedFlags = FeatureFlagsSchema.parse(req.body);
    
    // Update feature flags
    featureFlags = { ...featureFlags, ...validatedFlags };
    
    // In production, persist to Redis or database
    // await redis.set('feature-flags', JSON.stringify(featureFlags));
    
    res.json({ 
      message: 'Feature flags updated successfully',
      flags: featureFlags 
    });
  } catch (error) {
    console.error('Error updating feature flags:', error);
    if (error instanceof z.ZodError) {
      return res.status(400).json({ 
        error: 'Invalid feature flags data',
        details: error.errors 
      });
    }
    res.status(500).json({ error: 'Failed to update feature flags' });
  }
});

// Reset feature flags to defaults
router.post('/reset', (req, res) => {
  try {
    // In production, add authentication middleware here
    // const { isAdmin } = req.user;
    // if (!isAdmin) {
    //   return res.status(403).json({ error: 'Admin access required' });
    // }

    featureFlags = {};
    
    res.json({ 
      message: 'Feature flags reset to defaults',
      flags: featureFlags 
    });
  } catch (error) {
    console.error('Error resetting feature flags:', error);
    res.status(500).json({ error: 'Failed to reset feature flags' });
  }
});

// Get feature flag status for a specific feature
router.get('/:feature', (req, res) => {
  try {
    const { feature } = req.params;
    
    const env = process.env.NODE_ENV || 'development';
    const defaultFlags = {
      development: {
        mediaRounds: true,
        geoMap: true,
        melodyRound: true,
        sceneRound: true,
        analytics: true,
        sentry: false,
        newUI: true,
        experimentalFeatures: true,
        canaryMediaRounds: true,
        canaryUserTesting: true,
        canaryFeedbackCollection: true,
        canaryMetricsCollection: true,
        mediaRoundVideo: true,
        mediaRoundAudio: true,
        mediaRoundHLS: true,
        mediaRoundSynchronization: true,
      },
      staging: {
        mediaRounds: true,
        geoMap: true,
        melodyRound: true,
        sceneRound: true,
        analytics: true,
        sentry: true,
        newUI: true,
        experimentalFeatures: false,
        canaryMediaRounds: true,
        canaryUserTesting: true,
        canaryFeedbackCollection: true,
        canaryMetricsCollection: true,
        mediaRoundVideo: true,
        mediaRoundAudio: true,
        mediaRoundHLS: true,
        mediaRoundSynchronization: true,
      },
      canary: {
        mediaRounds: true,
        geoMap: true,
        melodyRound: true,
        sceneRound: true,
        analytics: true,
        sentry: true,
        newUI: true,
        experimentalFeatures: true,
        canaryMediaRounds: true,
        canaryUserTesting: true,
        canaryFeedbackCollection: true,
        canaryMetricsCollection: true,
        mediaRoundVideo: true,
        mediaRoundAudio: true,
        mediaRoundHLS: true,
        mediaRoundSynchronization: true,
      },
      production: {
        mediaRounds: false,
        geoMap: false,
        melodyRound: false,
        sceneRound: false,
        analytics: true,
        sentry: true,
        newUI: false,
        experimentalFeatures: false,
        canaryMediaRounds: false,
        canaryUserTesting: false,
        canaryFeedbackCollection: false,
        canaryMetricsCollection: false,
        mediaRoundVideo: false,
        mediaRoundAudio: false,
        mediaRoundHLS: false,
        mediaRoundSynchronization: false,
      },
    };

    const defaultValue = defaultFlags[env as keyof typeof defaultFlags][feature as keyof typeof defaultFlags.development];
    const currentValue = featureFlags[feature] ?? defaultValue;
    
    res.json({ 
      feature,
      enabled: currentValue,
      source: featureFlags[feature] !== undefined ? 'runtime' : 'default'
    });
  } catch (error) {
    console.error('Error getting feature flag:', error);
    res.status(500).json({ error: 'Failed to get feature flag' });
  }
});

export default router;

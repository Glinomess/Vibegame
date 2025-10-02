// Feature Flags System
export interface FeatureFlags {
  mediaRounds: boolean;
  geoMap: boolean;
  melodyRound: boolean;
  sceneRound: boolean;
  analytics: boolean;
  sentry: boolean;
  newUI: boolean;
  experimentalFeatures: boolean;
}

// Default feature flags
const defaultFlags: FeatureFlags = {
  mediaRounds: false,
  geoMap: false,
  melodyRound: false,
  sceneRound: false,
  analytics: false,
  sentry: false,
  newUI: false,
  experimentalFeatures: false,
};

// Environment-based feature flags
const getEnvironmentFlags = (): Partial<FeatureFlags> => {
  const env = import.meta.env.MODE;
  
  switch (env) {
    case 'development':
      return {
        mediaRounds: true,
        geoMap: true,
        melodyRound: true,
        sceneRound: true,
        analytics: true,
        sentry: false,
        newUI: true,
        experimentalFeatures: true,
      };
    case 'staging':
      return {
        mediaRounds: true,
        geoMap: true,
        melodyRound: true,
        sceneRound: true,
        analytics: true,
        sentry: true,
        newUI: true,
        experimentalFeatures: false,
      };
    case 'production':
      return {
        mediaRounds: false, // Initially disabled
        geoMap: false, // Initially disabled
        melodyRound: false, // Initially disabled
        sceneRound: false, // Initially disabled
        analytics: true,
        sentry: true,
        newUI: false,
        experimentalFeatures: false,
      };
    default:
      return {};
  }
};

// Runtime feature flags (can be overridden by API)
let runtimeFlags: Partial<FeatureFlags> = {};

// Initialize feature flags
export const initializeFeatureFlags = async (): Promise<void> => {
  try {
    // Try to fetch feature flags from API
    const response = await fetch('/api/feature-flags');
    if (response.ok) {
      runtimeFlags = await response.json();
    }
  } catch (error) {
    console.warn('Failed to fetch feature flags from API:', error);
  }
};

// Get current feature flags
export const getFeatureFlags = (): FeatureFlags => {
  return {
    ...defaultFlags,
    ...getEnvironmentFlags(),
    ...runtimeFlags,
  };
};

// Check if a feature is enabled
export const isFeatureEnabled = (feature: keyof FeatureFlags): boolean => {
  const flags = getFeatureFlags();
  return flags[feature] || false;
};

// Update feature flags at runtime
export const updateFeatureFlags = (newFlags: Partial<FeatureFlags>): void => {
  runtimeFlags = { ...runtimeFlags, ...newFlags };
  
  // Emit event for components to react
  window.dispatchEvent(new CustomEvent('featureFlagsUpdated', {
    detail: getFeatureFlags()
  }));
};

// Feature flag hooks for Vue components
// Note: useFeatureFlag should be implemented in a separate composable file

// Media rounds specific feature flag
export const isMediaRoundsEnabled = (): boolean => {
  return isFeatureEnabled('mediaRounds');
};

// Analytics feature flag
export const isAnalyticsEnabled = (): boolean => {
  return isFeatureEnabled('analytics');
};

// Sentry feature flag
export const isSentryEnabled = (): boolean => {
  return isFeatureEnabled('sentry');
};

// GeoMap feature flag
export const isGeoMapEnabled = (): boolean => {
  return isFeatureEnabled('geoMap');
};

// Melody round feature flag
export const isMelodyRoundEnabled = (): boolean => {
  return isFeatureEnabled('melodyRound');
};

// Scene round feature flag
export const isSceneRoundEnabled = (): boolean => {
  return isFeatureEnabled('sceneRound');
};

// Check if any media round is enabled
export const isAnyMediaRoundEnabled = (): boolean => {
  return isFeatureEnabled('mediaRounds') || isFeatureEnabled('melodyRound') || isFeatureEnabled('sceneRound');
};

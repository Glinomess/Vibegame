/**
 * Server-side PostHog Integration
 * 
 * Provides server-side analytics tracking for better observability
 * and to ensure events are captured even if client-side tracking fails.
 */

import { PostHog } from 'posthog-node';

let posthog: PostHog | null = null;

export function initPostHog() {
  const posthogKey = process.env.POSTHOG_KEY;
  const posthogHost = process.env.POSTHOG_HOST || 'https://app.posthog.com';
  
  if (!posthogKey) {
    console.log('PostHog key not provided, skipping PostHog initialization');
    return null;
  }

  posthog = new PostHog(posthogKey, {
    host: posthogHost,
    flushAt: 1, // Send events immediately
    flushInterval: 1000, // 1 second
  });

  console.log('PostHog initialized successfully');
  return posthog;
}

export function trackServerEvent(event: string, properties: Record<string, any>, distinctId?: string) {
  if (!posthog) {
    console.warn('PostHog not initialized, event not tracked:', event);
    return;
  }

  try {
    posthog.capture({
      distinctId: distinctId || 'server',
      event,
      properties: {
        ...properties,
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV || 'development',
        version: process.env.npm_package_version || 'unknown',
        source: 'server',
      },
    });
  } catch (error) {
    console.error('Failed to track PostHog event:', error);
  }
}

export function identifyUser(distinctId: string, properties: Record<string, any>) {
  if (!posthog) {
    console.warn('PostHog not initialized, user not identified');
    return;
  }

  try {
    posthog.identify({
      distinctId,
      properties,
    });
  } catch (error) {
    console.error('Failed to identify user in PostHog:', error);
  }
}

export function setUserProperties(distinctId: string, properties: Record<string, any>) {
  if (!posthog) {
    console.warn('PostHog not initialized, properties not set');
    return;
  }

  try {
    posthog.setPersonProperties({
      distinctId,
      properties,
    });
  } catch (error) {
    console.error('Failed to set user properties in PostHog:', error);
  }
}

export function flushPostHog() {
  if (posthog) {
    posthog.flush();
  }
}

// Graceful shutdown
process.on('SIGINT', () => {
  flushPostHog();
  if (posthog) {
    posthog.shutdown();
  }
});

process.on('SIGTERM', () => {
  flushPostHog();
  if (posthog) {
    posthog.shutdown();
  }
});

import { trackEvent } from './analytics';

export interface FunnelStep {
  step: string;
  event: string;
  properties?: Record<string, any>;
}

export interface FunnelConfig {
  name: string;
  steps: FunnelStep[];
}

// Simple funnel: creation → game → results
export const GAME_FUNNEL: FunnelConfig = {
  name: 'Game Funnel',
  steps: [
    {
      step: 'creation',
      event: 'room_created',
      properties: {
        funnel_step: 'creation',
        funnel_name: 'Game Funnel',
      }
    },
    {
      step: 'game',
      event: 'round_started',
      properties: {
        funnel_step: 'game',
        funnel_name: 'Game Funnel',
      }
    },
    {
      step: 'results',
      event: 'round_result',
      properties: {
        funnel_step: 'results',
        funnel_name: 'Game Funnel',
      }
    }
  ]
};

export function trackFunnelStep(step: string, event: string, properties: Record<string, any> = {}) {
  const funnelProperties = {
    ...properties,
    funnel_step: step,
    funnel_name: 'Game Funnel',
    funnel_timestamp: new Date().toISOString(),
  };

  trackEvent({
    event: event as any,
    properties: funnelProperties as any,
  });
}

export function trackFunnelConversion(step: string, event: string, properties: Record<string, any> = {}) {
  trackFunnelStep(step, event, {
    ...properties,
    funnel_conversion: true,
  });
}

// Convenience functions for specific funnel steps
export function trackFunnelCreation(properties: Record<string, any> = {}) {
  trackFunnelStep('creation', 'room_created', properties);
}

export function trackFunnelGame(properties: Record<string, any> = {}) {
  trackFunnelStep('game', 'round_started', properties);
}

export function trackFunnelResults(properties: Record<string, any> = {}) {
  trackFunnelStep('results', 'round_result', properties);
}

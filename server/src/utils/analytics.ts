/**
 * Server-side Analytics Tracking
 * 
 * Tracks analytics events on the server side for better observability
 * and to ensure events are captured even if client-side tracking fails.
 */

import { captureMessage } from '../config/sentry.js';
import { trackServerEvent as trackPostHogEvent } from './posthog.js';

export interface ServerAnalyticsEvent {
  event: string;
  properties: Record<string, any>;
  timestamp: string;
  environment: string;
  version: string;
}

export interface RoomCreatedEvent extends ServerAnalyticsEvent {
  event: 'room_created';
  properties: {
    room_id: string;
    room_code: string;
    locale: string;
    host_name: string;
    team_name?: string;
    ip_address?: string;
  };
}

export interface PlayerJoinedEvent extends ServerAnalyticsEvent {
  event: 'player_joined';
  properties: {
    room_id: string;
    room_code: string;
    player_name: string;
    role: string;
    team_name?: string;
    team_id?: string;
    ip_address?: string;
  };
}

export interface RoundStartedEvent extends ServerAnalyticsEvent {
  event: 'round_started';
  properties: {
    room_id: string;
    room_code: string;
    round_id: string;
    match_id: string;
    round_type: string;
    duration_ms: number;
    question_id?: string;
    participants_count: number;
  };
}

export interface AnswerSubmittedEvent extends ServerAnalyticsEvent {
  event: 'answer_submitted';
  properties: {
    room_id: string;
    room_code: string;
    round_id: string;
    match_id: string;
    team_id: string;
    team_name: string;
    round_type: string;
    correct: boolean;
    score_delta: number;
    elapsed_ms: number;
    response_time_ms: number;
  };
}

export interface ScoreUpdatedEvent extends ServerAnalyticsEvent {
  event: 'score_updated';
  properties: {
    room_id: string;
    room_code: string;
    team_id: string;
    team_name: string;
    score_delta: number;
    new_score: number;
    reason: string;
    round_id?: string;
  };
}

export interface MediaPlayEvent extends ServerAnalyticsEvent {
  event: 'media_play';
  properties: {
    room_id: string;
    room_code: string;
    clip_id: string;
    media_type: string;
    duration_ms?: number;
    synchronized: boolean;
    server_time_ms?: number;
    participants_count: number;
  };
}

export interface MediaDesyncEvent extends ServerAnalyticsEvent {
  event: 'media_desync';
  properties: {
    room_id: string;
    room_code: string;
    clip_id: string;
    media_type: string;
    drift_ms: number;
    sync_latency_ms: number;
    participants_count: number;
  };
}

export type ServerAnalyticsEventType = 
  | RoomCreatedEvent
  | PlayerJoinedEvent
  | RoundStartedEvent
  | AnswerSubmittedEvent
  | ScoreUpdatedEvent
  | MediaPlayEvent
  | MediaDesyncEvent;

export function trackServerEvent(event: ServerAnalyticsEventType) {
  // Add common properties
  const enrichedEvent = {
    ...event,
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    version: process.env.npm_package_version || 'unknown',
  };

  // Log to Sentry as breadcrumb for observability
  captureMessage(`Analytics: ${event.event}`, 'info', {
    event: enrichedEvent.event,
    properties: enrichedEvent.properties,
    timestamp: enrichedEvent.timestamp,
  });

  // Send to PostHog
  trackPostHogEvent(event.event, enrichedEvent.properties, enrichedEvent.properties.room_id);

  if (process.env.NODE_ENV === 'development') {
    console.log('Server analytics event:', enrichedEvent);
  }
}

// Convenience functions for specific events
export function trackRoomCreated(properties: RoomCreatedEvent['properties']) {
  trackServerEvent({ 
    event: 'room_created', 
    properties: {
      ...properties,
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
      version: process.env.npm_package_version || 'unknown',
    }
  });
}

export function trackPlayerJoined(properties: PlayerJoinedEvent['properties']) {
  trackServerEvent({ 
    event: 'player_joined', 
    properties: {
      ...properties,
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
      version: process.env.npm_package_version || 'unknown',
    }
  });
}

export function trackRoundStarted(properties: RoundStartedEvent['properties']) {
  trackServerEvent({ 
    event: 'round_started', 
    properties: {
      ...properties,
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
      version: process.env.npm_package_version || 'unknown',
    }
  });
}

export function trackAnswerSubmitted(properties: AnswerSubmittedEvent['properties']) {
  trackServerEvent({ 
    event: 'answer_submitted', 
    properties: {
      ...properties,
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
      version: process.env.npm_package_version || 'unknown',
    }
  });
}

export function trackScoreUpdated(properties: ScoreUpdatedEvent['properties']) {
  trackServerEvent({ 
    event: 'score_updated', 
    properties: {
      ...properties,
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
      version: process.env.npm_package_version || 'unknown',
    }
  });
}

export function trackMediaPlay(properties: MediaPlayEvent['properties']) {
  trackServerEvent({ 
    event: 'media_play', 
    properties: {
      ...properties,
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
      version: process.env.npm_package_version || 'unknown',
    }
  });
}

export function trackMediaDesync(properties: MediaDesyncEvent['properties']) {
  trackServerEvent({ 
    event: 'media_desync', 
    properties: {
      ...properties,
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
      version: process.env.npm_package_version || 'unknown',
    }
  });
}

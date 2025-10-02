import posthog from 'posthog-js';

// GA4 integration
declare global {
  interface Window {
    gtag: (...args: any[]) => void;
    dataLayer: any[];
  }
}

export interface AnalyticsEvent {
  event: string;
  properties?: Record<string, any>;
}

export interface RoomCreatedEvent extends AnalyticsEvent {
  event: 'room_created';
  properties: {
    room_id: string;
    room_code: string;
    locale: string;
    host_name: string;
    team_name?: string;
  };
}

export interface PlayerJoinedEvent extends AnalyticsEvent {
  event: 'player_joined';
  properties: {
    room_id: string;
    room_code: string;
    player_name: string;
    role: string;
    team_name?: string;
    team_id?: string;
  };
}

export interface RoundStartedEvent extends AnalyticsEvent {
  event: 'round_started';
  properties: {
    room_id: string;
    room_code: string;
    round_id: string;
    match_id: string;
    round_type: string;
    duration_ms: number;
    question_id?: string;
  };
}

export interface AnswerSubmittedEvent extends AnalyticsEvent {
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
  };
}

export interface ScoreUpdatedEvent extends AnalyticsEvent {
  event: 'score_updated';
  properties: {
    room_id: string;
    room_code: string;
    team_id: string;
    team_name: string;
    score_delta: number;
    new_score: number;
    reason: string;
  };
}

export interface MediaPlayEvent extends AnalyticsEvent {
  event: 'media_play';
  properties: {
    room_id: string;
    room_code: string;
    clip_id: string;
    media_type: string;
    duration_ms?: number;
    synchronized: boolean;
    server_time_ms?: number;
  };
}

export interface MediaDesyncEvent extends AnalyticsEvent {
  event: 'media_desync';
  properties: {
    room_id: string;
    room_code: string;
    clip_id: string;
    media_type: string;
    drift_ms: number;
    sync_latency_ms: number;
  };
}

export interface MediaSyncEvent extends AnalyticsEvent {
  event: 'media_sync';
  properties: {
    room_id: string;
    room_code: string;
    clip_id: string;
    media_type: string;
    target_time_ms: number;
    actual_time_ms: number;
    sync_accuracy_ms: number;
    resync_duration_ms: number;
    offset_ms: number;
  };
}

export type AnalyticsEventType = 
  | RoomCreatedEvent
  | PlayerJoinedEvent
  | RoundStartedEvent
  | AnswerSubmittedEvent
  | ScoreUpdatedEvent
  | MediaPlayEvent
  | MediaDesyncEvent
  | MediaSyncEvent;

export function initAnalytics() {
  const posthogKey = import.meta.env.VITE_POSTHOG_KEY;
  const posthogHost = import.meta.env.VITE_POSTHOG_HOST || 'https://app.posthog.com';
  const ga4MeasurementId = import.meta.env.VITE_GA4_MEASUREMENT_ID;
  
  let analyticsInitialized = false;

  // Initialize PostHog
  if (posthogKey) {
    posthog.init(posthogKey, {
      api_host: posthogHost,
      person_profiles: 'identified_only',
      capture_pageview: false, // We'll handle page views manually
      capture_pageleave: false,
      loaded: () => {
        if (import.meta.env.MODE === 'development') {
          console.log('PostHog loaded successfully');
        }
        analyticsInitialized = true;
      }
    });
  } else {
    console.warn('PostHog key not found, PostHog analytics disabled');
  }

  // Initialize GA4
  if (ga4MeasurementId) {
    // Load GA4 script
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${ga4MeasurementId}`;
    document.head.appendChild(script);

    // Initialize dataLayer and gtag
    window.dataLayer = window.dataLayer || [];
    window.gtag = function() {
      window.dataLayer.push(arguments);
    };

    // Configure GA4
    window.gtag('js', new Date());
    window.gtag('config', ga4MeasurementId, {
      send_page_view: false, // We'll handle page views manually
      anonymize_ip: true,
      allow_google_signals: false,
    });

    if (import.meta.env.MODE === 'development') {
      console.log('GA4 loaded successfully');
    }
    analyticsInitialized = true;
  } else {
    console.warn('GA4 measurement ID not found, GA4 analytics disabled');
  }

  if (!analyticsInitialized) {
    console.warn('No analytics providers configured');
  }

  return { posthog: posthogKey ? posthog : null, ga4: !!ga4MeasurementId };
}

export function trackEvent(event: AnalyticsEventType) {
  // Add common properties
  const enrichedEvent = {
    ...event,
    properties: {
      ...event.properties,
      timestamp: new Date().toISOString(),
      environment: import.meta.env.MODE,
      version: import.meta.env.npm_package_version || 'unknown',
    }
  };

  // Track with PostHog
  if (posthog.__loaded) {
    posthog.capture(event.event, enrichedEvent.properties);
  } else {
    console.warn('PostHog not loaded, event not tracked in PostHog:', event);
  }

  // Track with GA4
  if (window.gtag) {
    // Map our events to GA4 event format
    const ga4EventName = mapToGA4Event(event.event);
    const ga4Properties = mapToGA4Properties(event.event, enrichedEvent.properties);
    
    window.gtag('event', ga4EventName, ga4Properties);
  } else {
    console.warn('GA4 not loaded, event not tracked in GA4:', event);
  }
  
  if (import.meta.env.MODE === 'development') {
    console.log('Analytics event tracked:', enrichedEvent);
  }
}

// Map our event names to GA4 event names
function mapToGA4Event(eventName: string): string {
  const eventMap: Record<string, string> = {
    'room_created': 'room_created',
    'player_joined': 'player_joined',
    'round_started': 'round_started',
    'answer_submitted': 'answer_submitted',
    'score_updated': 'score_updated',
    'media_play': 'media_play',
    'media_desync': 'media_desync',
    'media_sync': 'media_sync',
  };
  
  return eventMap[eventName] || eventName;
}

// Map our properties to GA4 format
function mapToGA4Properties(eventName: string, properties: Record<string, any>): Record<string, any> {
  // GA4 has specific parameter requirements, so we map our properties accordingly
  const ga4Properties: Record<string, any> = {
    // Common parameters
    event_category: 'game',
    event_label: properties.room_code || 'unknown',
  };

  // Event-specific parameters
  switch (eventName) {
    case 'room_created':
      ga4Properties.custom_parameter_1 = properties.locale;
      ga4Properties.custom_parameter_2 = properties.host_name;
      break;
    case 'player_joined':
      ga4Properties.custom_parameter_1 = properties.role;
      ga4Properties.custom_parameter_2 = properties.team_name;
      break;
    case 'round_started':
      ga4Properties.custom_parameter_1 = properties.round_type;
      ga4Properties.value = properties.duration_ms;
      break;
    case 'answer_submitted':
      ga4Properties.custom_parameter_1 = properties.round_type;
      ga4Properties.custom_parameter_2 = properties.correct ? 'correct' : 'incorrect';
      ga4Properties.value = properties.score_delta;
      break;
    case 'score_updated':
      ga4Properties.value = properties.score_delta;
      ga4Properties.custom_parameter_1 = properties.reason;
      break;
    case 'media_play':
      ga4Properties.custom_parameter_1 = properties.media_type;
      ga4Properties.custom_parameter_2 = properties.synchronized ? 'sync' : 'async';
      break;
    case 'media_desync':
      ga4Properties.value = properties.drift_ms;
      ga4Properties.custom_parameter_1 = properties.media_type;
      break;
  }

  return ga4Properties;
}

export function identifyUser(userId: string, properties?: Record<string, any>) {
  // Identify user in PostHog
  if (posthog.__loaded) {
    posthog.identify(userId, properties);
  } else {
    console.warn('PostHog not loaded, user not identified in PostHog');
  }

  // Identify user in GA4
  if (window.gtag) {
    window.gtag('config', import.meta.env.VITE_GA4_MEASUREMENT_ID, {
      user_id: userId,
      custom_map: {
        user_role: properties?.role || 'unknown',
        team_name: properties?.teamName || 'unknown',
      }
    });
  } else {
    console.warn('GA4 not loaded, user not identified in GA4');
  }
}

export function setUserProperties(properties: Record<string, any>) {
  if (!posthog.__loaded) {
    console.warn('PostHog not loaded, properties not set');
    return;
  }

  posthog.people.set(properties);
}

export function resetUser() {
  if (!posthog.__loaded) {
    console.warn('PostHog not loaded, user not reset');
    return;
  }

  posthog.reset();
}

// Convenience functions for specific events
export function trackRoomCreated(properties: RoomCreatedEvent['properties']) {
  trackEvent({ event: 'room_created', properties });
}

export function trackPlayerJoined(properties: PlayerJoinedEvent['properties']) {
  trackEvent({ event: 'player_joined', properties });
}

export function trackRoundStarted(properties: RoundStartedEvent['properties']) {
  trackEvent({ event: 'round_started', properties });
}

export function trackAnswerSubmitted(properties: AnswerSubmittedEvent['properties']) {
  trackEvent({ event: 'answer_submitted', properties });
}

export function trackScoreUpdated(properties: ScoreUpdatedEvent['properties']) {
  trackEvent({ event: 'score_updated', properties });
}

export function trackMediaPlay(properties: MediaPlayEvent['properties']) {
  trackEvent({ event: 'media_play', properties });
}

export function trackMediaDesync(properties: MediaDesyncEvent['properties']) {
  trackEvent({ event: 'media_desync', properties });
}

export function trackMediaSync(properties: MediaSyncEvent['properties']) {
  trackEvent({ event: 'media_sync', properties });
}

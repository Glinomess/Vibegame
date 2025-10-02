# Analytics Setup - PostHog + GA4

This document explains how to set up and use the dual analytics tracking system for the Erudit Battle application.

## Overview

The analytics system uses both PostHog and Google Analytics 4 to track the following events:
- `room_created` - When a room is created
- `player_joined` - When a player joins a room
- `round_started` - When a round starts
- `answer_submitted` - When a player submits an answer
- `score_updated` - When a team's score changes
- `media_play` - When media starts playing
- `media_desync` - When media synchronization issues occur
- `media_sync` - When media synchronization is successful

## Setup

### 1. Environment Configuration

Add the following environment variables to your `.env` file:

```env
# PostHog Analytics Configuration
VITE_POSTHOG_KEY=your-posthog-project-key
VITE_POSTHOG_HOST=https://app.posthog.com

# Google Analytics 4 Configuration
VITE_GA4_MEASUREMENT_ID=G-XXXXXXXXXX
```

### 2. PostHog Setup

1. Create a PostHog account at https://app.posthog.com
2. Create a new project
3. Copy the project API key
4. Add the key to your environment variables

### 3. Google Analytics 4 Setup

1. Go to [Google Analytics](https://analytics.google.com)
2. Create a new GA4 property
3. Get the Measurement ID (format: G-XXXXXXXXXX)
4. Add the ID to your environment variables

### 4. Testing

A test component is available at `src/components/TestAnalytics.vue` that allows you to test all analytics events.

## Funnel Tracking

The system includes a simple funnel: **creation → game → results**

- **Creation**: Room creation and player joining
- **Game**: Round starts and answer submissions
- **Results**: Round completion and scoring

## Event Properties

Each event includes relevant properties for analysis:

### Room Created
- `room_id`, `room_code`, `locale`
- `host_name`, `team_name`

### Player Joined
- `room_id`, `room_code`
- `player_name`, `role`, `team_name`, `team_id`

### Round Started
- `room_id`, `room_code`
- `round_id`, `match_id`, `round_type`
- `duration_ms`, `question_id`

### Answer Submitted
- `room_id`, `room_code`
- `round_id`, `match_id`, `team_id`, `team_name`
- `round_type`, `correct`, `score_delta`, `elapsed_ms`

### Score Updated
- `room_id`, `room_code`
- `team_id`, `team_name`
- `score_delta`, `new_score`, `reason`

### Media Play
- `room_id`, `room_code`
- `clip_id`, `media_type`, `duration_ms`
- `synchronized`, `server_time_ms`

### Media Desync
- `room_id`, `room_code`
- `clip_id`, `media_type`
- `drift_ms`, `sync_latency_ms`

## Dashboard Setup

### PostHog Dashboard

1. Go to your PostHog project dashboard
2. Navigate to "Insights" to create charts
3. Use the event names above to create funnels and charts
4. Set up the funnel: `room_created` → `round_started` → `round_result`

### Key Metrics to Track

1. **Room Creation Rate**: Number of rooms created per day
2. **Player Engagement**: Players joining rooms
3. **Game Completion**: Rounds started vs completed
4. **Answer Accuracy**: Correct vs incorrect answers
5. **Media Sync Issues**: Media desync events
6. **Funnel Conversion**: Creation → Game → Results

## Development

### Adding New Events

1. Add the event type to `src/utils/analytics.ts`
2. Create a tracking function
3. Call the function in the appropriate store/component
4. Update this documentation

### Testing Events

Use the `TestAnalytics.vue` component to test events during development. The component will show the last event sent in the UI.

## Production Considerations

- Events are only sent when PostHog is properly configured
- Development mode shows events in console
- Production mode sends events to PostHog
- User identification is handled automatically
- Events include timestamp and environment information

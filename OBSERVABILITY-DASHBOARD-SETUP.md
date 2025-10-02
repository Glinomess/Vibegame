# Observability Dashboard Setup

This guide explains how to set up comprehensive monitoring dashboards for the Erudit Battle application using Sentry and PostHog.

## Overview

The application includes comprehensive observability with:
- **Sentry**: Error tracking and performance monitoring
- **PostHog**: Event analytics and user behavior tracking
- **Server-side analytics**: Backup tracking for critical events

## Sentry Setup

### 1. Project Configuration

1. Create a new project in Sentry for both frontend and backend
2. Get your DSN from the project settings
3. Add environment variables to your `.env` files:

```env
# Frontend (.env)
VITE_SENTRY_DSN=https://your-dsn@sentry.io/project-id
VITE_SENTRY_RELEASE=erudit-battle@1.0.0

# Backend (.env)
SENTRY_DSN=https://your-dsn@sentry.io/project-id
SENTRY_RELEASE=erudit-battle-server@1.0.0
SENTRY_ORG=your-org
SENTRY_PROJECT=erudit-battle
SENTRY_AUTH_TOKEN=your-auth-token
```

### 2. Dashboard Configuration

#### Error Tracking Dashboard
1. Go to Sentry → Dashboards → Create Dashboard
2. Add widgets for:
   - **Error Rate**: `count()/count_if(transaction.duration,greater,0)`
   - **Top Errors**: `count() by error.type`
   - **Error Trends**: `count() by timestamp`
   - **Performance**: `avg(transaction.duration)`

#### Performance Dashboard
1. Create a new dashboard for performance monitoring
2. Add widgets for:
   - **Response Time**: `avg(transaction.duration)`
   - **Throughput**: `count()`
   - **Apdex Score**: `apdex(transaction.duration)`
   - **Slow Queries**: `avg(transaction.duration) by transaction`

### 3. Alerts Configuration

Set up alerts for:
- Error rate > 5%
- Response time > 2 seconds
- Memory usage > 80%
- Database connection errors

## PostHog Setup

### 1. Project Configuration

1. Create a PostHog account at https://app.posthog.com
2. Create a new project
3. Get your project API key
4. Add environment variables:

```env
# Frontend (.env)
VITE_POSTHOG_KEY=your-posthog-project-key
VITE_POSTHOG_HOST=https://app.posthog.com

# Backend (.env)
POSTHOG_KEY=your-posthog-project-key
POSTHOG_HOST=https://app.posthog.com
```

### 2. Dashboard Configuration

#### Game Analytics Dashboard
1. Go to PostHog → Dashboards → Create Dashboard
2. Add charts for:

**Room Management**
- Room Creation Rate: `room_created` events
- Player Join Rate: `player_joined` events
- Average Players per Room: `player_joined` / `room_created`

**Game Flow**
- Round Start Rate: `round_started` events
- Answer Submission Rate: `answer_submitted` events
- Completion Rate: `round_started` / `answer_submitted`

**Media Performance**
- Media Play Events: `media_play` events
- Media Sync Issues: `media_desync` events
- Sync Success Rate: `media_sync` / `media_play`

**User Engagement**
- Session Duration: Time between first and last event
- Retention: Users returning within 7 days
- Feature Usage: Most used round types

### 3. Funnel Analysis

Set up funnels to track user journey:
1. **Room Creation Funnel**:
   - Page Load → Room Created → Player Joined → Round Started
2. **Game Completion Funnel**:
   - Round Started → Answer Submitted → Score Updated → Round Completed
3. **Media Sync Funnel**:
   - Media Play → Media Sync → Successful Playback

### 4. Cohort Analysis

Create cohorts for:
- **Active Players**: Users who played in last 7 days
- **Room Creators**: Users who created rooms
- **High Performers**: Users with high scores
- **Media Issues**: Users experiencing sync problems

## Server-Side Analytics

### 1. Event Tracking

The server tracks these events automatically:
- `room_created`: When a room is created
- `player_joined`: When a player joins a room
- `round_started`: When a round starts
- `answer_submitted`: When an answer is submitted
- `score_updated`: When scores change
- `media_play`: When media starts playing
- `media_desync`: When media sync issues occur

### 2. Custom Metrics

Add custom metrics for:
- Database query performance
- Redis operation latency
- WebSocket connection health
- Memory usage patterns

## Monitoring Best Practices

### 1. Error Monitoring
- Set up alerts for new error types
- Monitor error trends over time
- Track error resolution time
- Monitor user impact of errors

### 2. Performance Monitoring
- Track response times for all endpoints
- Monitor database query performance
- Watch memory and CPU usage
- Track WebSocket connection stability

### 3. Business Metrics
- Monitor user engagement
- Track feature adoption
- Measure conversion rates
- Analyze user behavior patterns

### 4. Security Monitoring
- Track rate limiting triggers
- Monitor spam detection
- Watch for suspicious patterns
- Log security events

## Alert Configuration

### Sentry Alerts
```yaml
# Error Rate Alert
- name: "High Error Rate"
  condition: "error_rate > 0.05"
  action: "email,slack"
  
# Performance Alert
- name: "Slow Response Time"
  condition: "avg(response_time) > 2000"
  action: "email,slack"
```

### PostHog Alerts
```yaml
# User Drop-off Alert
- name: "High Drop-off Rate"
  condition: "funnel_conversion < 0.7"
  action: "email,slack"
  
# Feature Usage Alert
- name: "Low Feature Usage"
  condition: "feature_usage < 0.1"
  action: "email"
```

## Dashboard Examples

### 1. Real-time Operations Dashboard
- Current active rooms
- Live error rate
- Response time trends
- Memory usage
- Database connections

### 2. Business Intelligence Dashboard
- Daily active users
- Room creation trends
- Game completion rates
- User retention
- Revenue metrics (if applicable)

### 3. Technical Health Dashboard
- Server performance
- Database health
- Redis status
- WebSocket connections
- Error distribution

## Troubleshooting

### Common Issues
1. **Events not appearing**: Check API keys and network connectivity
2. **High error rates**: Review error details and stack traces
3. **Performance issues**: Check database queries and external dependencies
4. **Missing data**: Verify event tracking implementation

### Debug Mode
Enable debug mode in development:
```env
NODE_ENV=development
SENTRY_DEBUG=true
POSTHOG_DEBUG=true
```

## Maintenance

### Regular Tasks
- Review error trends weekly
- Update alert thresholds monthly
- Clean up old data quarterly
- Review dashboard effectiveness

### Data Retention
- Sentry: 90 days for errors, 30 days for performance
- PostHog: 1 year for events, 7 years for user data
- Server logs: 30 days

## Security Considerations

- Use environment variables for API keys
- Enable IP restrictions where possible
- Monitor for suspicious activity
- Regularly rotate API keys
- Use HTTPS for all communications

This setup provides comprehensive observability for the Erudit Battle application, enabling proactive monitoring and rapid issue resolution.
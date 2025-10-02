import * as Sentry from '@sentry/node';

export function initSentry() {
  if (!process.env.SENTRY_DSN) {
    console.log('Sentry DSN not provided, skipping Sentry initialization');
    return;
  }

  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV || 'development',
    release: process.env.SENTRY_RELEASE || 'erudit-battle-server@' + process.env.npm_package_version,
    
    // Set tracesSampleRate to 1.0 to capture 100% of the transactions for performance monitoring
    tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
    
    // Enhanced error filtering and context
    beforeSend(event, hint) {
      // Add custom context
      event.tags = {
        ...event.tags,
        component: 'backend',
        version: process.env.npm_package_version,
        nodeVersion: process.version,
        platform: process.platform,
      };
      
      if (process.env.NODE_ENV === 'development') {
        console.log('Sentry event:', event);
        console.log('Sentry hint:', hint);
      }
      
      // Filter out certain errors
      if (event.exception) {
        const error = hint.originalException;
        if (error instanceof Error) {
          // Filter out common non-critical errors
          if (error.message.includes('ECONNRESET') || 
              error.message.includes('EPIPE') ||
              error.message.includes('ENOTFOUND') ||
              error.message.includes('ECONNREFUSED')) {
            return null;
          }
          // Filter out Redis connection errors during development
          if (process.env.NODE_ENV === 'development' && 
              error.message.includes('Redis')) {
            return null;
          }
        }
      }
      
      return event;
    },
  });
  
  // Set user context
  Sentry.setUser({
    id: 'server',
  });
  
  // Set global tags for observability
  Sentry.setTags({
    component: 'backend',
    version: process.env.npm_package_version,
    environment: process.env.NODE_ENV || 'development',
  });
  
  return Sentry;
}

// Helper function to capture exceptions
export function captureException(error: Error, context?: any) {
  Sentry.captureException(error, {
    tags: {
      component: 'backend',
    },
    extra: context,
  });
}

// Helper function to capture messages
export function captureMessage(message: string, level: 'info' | 'warning' | 'error' = 'info', context?: any) {
  Sentry.captureMessage(message, {
    level,
    tags: {
      component: 'backend',
    },
    extra: context,
  });
}

// Helper function to add breadcrumb
export function addBreadcrumb(message: string, category: string = 'custom', level: 'info' | 'warning' | 'error' = 'info') {
  Sentry.addBreadcrumb({
    message,
    category,
    level,
    timestamp: Date.now() / 1000,
  });
}

// Helper function to set user context
export function setUserContext(user: { id: string; username?: string; email?: string }) {
  Sentry.setUser(user);
}

// Helper function to set custom context
export function setContext(key: string, context: any) {
  Sentry.setContext(key, context);
}

// Helper function to set tags
export function setTag(key: string, value: string) {
  Sentry.setTag(key, value);
}

// Helper function to set room context for better observability
export function setRoomContext(roomId: string, roundType?: string) {
  Sentry.setContext('room', {
    room_id: roomId,
    round_type: roundType,
  });
  
  Sentry.setTags({
    roomId,
    roundType: roundType || 'unknown',
  });
}

// Helper function to track performance metrics
export function trackPerformance(name: string, value: number, unit: string = 'millisecond') {
  Sentry.addBreadcrumb({
    message: `Performance: ${name}`,
    level: 'info',
    data: {
      value,
      unit,
      timestamp: Date.now(),
    },
  });
}

// Express middleware for Sentry
export const sentryRequestHandler = (req: any, res: any, next: any) => {
  // Skip Sentry middleware if not initialized
  if (!process.env.SENTRY_DSN) {
    return next();
  }
  const integration = Sentry.expressIntegration();
  return (integration as any).requestHandler(req, res, next);
};

export const sentryTracingMiddleware = (req: any, res: any, next: any) => {
  // Skip Sentry middleware if not initialized
  if (!process.env.SENTRY_DSN) {
    return next();
  }
  const integration = Sentry.expressIntegration();
  return (integration as any).tracingHandler(req, res, next);
};
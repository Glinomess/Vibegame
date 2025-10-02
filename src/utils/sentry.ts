import type { App } from 'vue';
import type { Router } from 'vue-router';
import * as Sentry from '@sentry/vue';

type BreadcrumbLevel = 'info' | 'warning' | 'error';

type RoomContext = {
  id: string;
  code: string;
  locale: string;
};

type UserContext = {
  id: string;
  name: string;
  role: string;
  teamName?: string;
};

export function initSentry(app: App, router: Router) {
  const isProduction = import.meta.env.MODE === 'production';

  Sentry.init({
    app,
    dsn: import.meta.env.VITE_SENTRY_DSN,
    environment: import.meta.env.MODE,
    release:
      import.meta.env.VITE_SENTRY_RELEASE ?? `erudit-battle@${import.meta.env.npm_package_version}`,
    integrations: [
      Sentry.browserTracingIntegration({
        router,
      }),
    ],
    tracesSampleRate: isProduction ? 0.1 : 1.0,
    profilesSampleRate: isProduction ? 0.1 : 1.0,
    beforeSend(event, hint) {
      const tags = {
        component: 'frontend',
        version: import.meta.env.npm_package_version,
        userAgent: navigator.userAgent,
        url: window.location.href,
      } satisfies Record<string, string | undefined>;

      event.tags = { ...event.tags, ...tags };

      const roomId = sessionStorage.getItem('roomId') ?? undefined;
      const roomCode = sessionStorage.getItem('roomCode') ?? undefined;
      if (roomId) {
        event.tags = { ...event.tags, roomId };
      }
      if (roomCode) {
        event.tags = { ...event.tags, roomCode };
      }

      const userId = sessionStorage.getItem('userId');
      const userName = sessionStorage.getItem('userName');
      if (userId) {
        event.user = {
          id: userId,
          username: userName ?? 'unknown',
        };
      }

      if (!isProduction) {
        console.debug('Sentry event', event);
        console.debug('Sentry hint', hint);
      }

      if (event.exception) {
        const original = hint?.originalException;
        if (original instanceof Error) {
          if (original.message.includes('Network Error') && !original.message.includes('500')) {
            return null;
          }
          if (original.message.includes('ResizeObserver loop limit exceeded')) {
            return null;
          }
          if (!isProduction && /websocket/i.test(original.message)) {
            return null;
          }
        }
      }

      return event;
    },
  });

  Sentry.setUser({ id: 'anonymous' });

  return Sentry;
}

export function captureException(error: Error, context?: Record<string, unknown>) {
  Sentry.captureException(error, {
    tags: { component: 'frontend' },
    extra: context,
  });
}

export function captureMessage(
  message: string,
  level: BreadcrumbLevel = 'info',
  context?: Record<string, unknown>,
) {
  Sentry.captureMessage(message, {
    level,
    extra: context,
    tags: { component: 'frontend' },
  });
}

export function addBreadcrumb(message: string, category = 'custom', level: BreadcrumbLevel = 'info') {
  Sentry.addBreadcrumb({
    message,
    category,
    level,
    timestamp: Date.now() / 1000,
  });
}

export function setUserContext(user: { id: string; username?: string; email?: string }) {
  Sentry.setUser(user);
}

export function setContext(key: string, context: Record<string, unknown>) {
  Sentry.setContext(key, context);
}

export function setTag(key: string, value: string) {
  Sentry.setTag(key, value);
}

export function updateUserContext(user: UserContext) {
  Sentry.setUser({
    id: user.id,
    username: user.name,
  });

  sessionStorage.setItem('userId', user.id);
  sessionStorage.setItem('userName', user.name);

  Sentry.setContext('user', {
    role: user.role,
    teamName: user.teamName,
  });
}

export function updateRoomContext(room: RoomContext) {
  sessionStorage.setItem('roomId', room.id);
  sessionStorage.setItem('roomCode', room.code);

  Sentry.setContext('room', {
    id: room.id,
    code: room.code,
    locale: room.locale,
  });

  Sentry.setTag('roomId', room.id);
  Sentry.setTag('roomCode', room.code);
}

export function updateRoundContext(roundType: string) {
  sessionStorage.setItem('roundType', roundType);
  Sentry.setContext('round', { type: roundType });
  Sentry.setTag('roundType', roundType);
}

export function clearRoomContext() {
  sessionStorage.removeItem('roomId');
  sessionStorage.removeItem('roomCode');

  Sentry.setContext('room', {});
  Sentry.setTag('roomId', '');
  Sentry.setTag('roomCode', '');
}

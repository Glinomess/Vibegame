const BLOCKED_KEYS = [
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  ' ',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'j',
  'k',
  'l',
  'J',
  'K',
  'L'
] as const;

type CleanupFn = () => void;

function stopEvent(event: Event) {
  event.preventDefault();
  event.stopPropagation();
}

export function preventSeek(video: HTMLVideoElement | HTMLAudioElement): CleanupFn {
  let lastTime = 0;
  let isSeeking = false;

  const updateLastTime = () => {
    if (!isSeeking) {
      lastTime = video.currentTime;
    }
  };

  const handleSeeking = () => {
    isSeeking = true;
    if (Math.abs(video.currentTime - lastTime) > 0.1) {
      video.currentTime = lastTime;
    }
    window.setTimeout(() => {
      isSeeking = false;
    }, 50);
  };

  const handleSeeked = () => {
    if (Math.abs(video.currentTime - lastTime) > 0.1) {
      video.currentTime = lastTime;
    }
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (BLOCKED_KEYS.includes(event.key as (typeof BLOCKED_KEYS)[number])) {
      stopEvent(event);
    }
  };

  const handleWheel = (event: WheelEvent) => {
    stopEvent(event);
  };

  const handleTouch = (event: TouchEvent) => {
    if (event.touches.length > 1) {
      stopEvent(event);
    }
  };

  const handleDrag = (event: DragEvent) => {
    stopEvent(event);
  };

  const handleContextMenu = (event: MouseEvent) => {
    stopEvent(event);
  };

  const handlers: Array<[string, EventListenerOrEventListenerObject]> = [
    ['timeupdate', updateLastTime],
    ['seeking', handleSeeking],
    ['seeked', handleSeeked],
    ['keydown', handleKeyDown as EventListener],
    ['wheel', handleWheel as EventListener],
    ['touchstart', handleTouch as EventListener],
    ['touchmove', handleTouch as EventListener],
    ['dragstart', handleDrag as EventListener],
    ['contextmenu', handleContextMenu as EventListener],
    ['selectstart', stopEvent],
  ];

  handlers.forEach(([event, handler]) => {
    video.addEventListener(event, handler, { passive: false });
  });

  video.style.userSelect = 'none';
  video.style.setProperty('webkitUserSelect', 'none');
  video.style.setProperty('webkitTouchCallout', 'none');
  video.style.setProperty('webkitUserDrag', 'none');

  const originalCurrentTime = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime');
  if (originalCurrentTime) {
    Object.defineProperty(video, 'currentTime', {
      configurable: true,
      enumerable: false,
      get: () => lastTime,
      set: (value: number) => {
        if (Math.abs(value - lastTime) <= 0.25) {
          lastTime = value;
        }
      },
    });
  }

  return () => {
    handlers.forEach(([event, handler]) => {
      video.removeEventListener(event, handler);
    });

    if (originalCurrentTime) {
      Object.defineProperty(video, 'currentTime', originalCurrentTime);
    }
  };
}

export function isSignedUrl(url: string): boolean {
  return url.includes('X-Amz-Algorithm') && url.includes('X-Amz-Signature');
}

export async function getSignedUrl(url: string, action: 'play' | 'stop'): Promise<string> {
  try {
    const endpoint = action === 'play' ? '/api/media/play' : '/api/media/stop';
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, ...(action === 'play' ? { ttl: 120 } : {}) }),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data: { success: boolean; signedUrl?: string; error?: string } = await response.json();
    if (!data.success || !data.signedUrl) {
      throw new Error(data.error || 'Failed to get signed URL');
    }

    return data.signedUrl;
  } catch (error) {
    console.error('Error getting signed URL:', error);
    return url;
  }
}

export async function validateSignedUrl(url: string): Promise<boolean> {
  try {
    const response = await fetch('/api/media/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });

    if (!response.ok) {
      return false;
    }

    const data: { success: boolean; isValid: boolean } = await response.json();
    return data.success && data.isValid;
  } catch (error) {
    console.error('Error validating signed URL:', error);
    return false;
  }
}

class SignedUrlCache {
  private cache = new Map<string, { url: string; expiresAt: number }>();

  set(key: string, url: string, ttlSeconds: number) {
    const expiresAt = Date.now() + ttlSeconds * 1000;
    this.cache.set(key, { url, expiresAt });
  }

  get(key: string): string | null {
    const entry = this.cache.get(key);
    if (!entry) {
      return null;
    }

    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }

    return entry.url;
  }

  clear() {
    this.cache.clear();
  }

  cleanup() {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (entry.expiresAt <= now) {
        this.cache.delete(key);
      }
    }
  }
}

export const signedUrlCache = new SignedUrlCache();

setInterval(() => signedUrlCache.cleanup(), 30_000);

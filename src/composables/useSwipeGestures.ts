import { ref, onMounted, onUnmounted, type Ref } from 'vue';

export interface SwipeOptions {
  threshold?: number; // Minimum distance for a swipe (in pixels)
  velocity?: number; // Minimum velocity for a swipe (in pixels per ms)
  direction?: 'horizontal' | 'vertical' | 'both';
  onSwipeLeft?: (event: SwipeEvent) => void;
  onSwipeRight?: (event: SwipeEvent) => void;
  onSwipeUp?: (event: SwipeEvent) => void;
  onSwipeDown?: (event: SwipeEvent) => void;
  onSwipeStart?: (event: TouchEvent) => void;
  onSwipeEnd?: (event: TouchEvent) => void;
  disabled?: boolean;
  preventDefault?: boolean;
}

export interface SwipeEvent {
  direction: 'left' | 'right' | 'up' | 'down';
  distance: number;
  velocity: number;
  duration: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  originalEvent: TouchEvent;
}

export interface SwipeState {
  isSwipeActive: Ref<boolean>;
  swipeDirection: Ref<string | null>;
  swipeDistance: Ref<number>;
  swipeVelocity: Ref<number>;
}

/**
 * Composable for touch swipe gestures
 */
export function useSwipeGestures(
  element: Ref<HTMLElement | null>,
  options: SwipeOptions = {}
): SwipeState {
  const {
    threshold = 50,
    velocity = 0.3,
    direction = 'both',
    onSwipeLeft,
    onSwipeRight,
    onSwipeUp,
    onSwipeDown,
    onSwipeStart,
    onSwipeEnd,
    disabled = false,
    preventDefault = true
  } = options;

  const isSwipeActive = ref(false);
  const swipeDirection = ref<string | null>(null);
  const swipeDistance = ref(0);
  const swipeVelocity = ref(0);

  let startX = 0;
  let startY = 0;
  let startTime = 0;
  let currentX = 0;
  let currentY = 0;

  const handleTouchStart = (event: TouchEvent) => {
    if (disabled) return;

    if (preventDefault) {
      event.preventDefault();
    }

    const touch = event.touches[0];
    startX = touch.clientX;
    startY = touch.clientY;
    startTime = Date.now();
    currentX = startX;
    currentY = startY;

    isSwipeActive.value = true;
    swipeDirection.value = null;
    swipeDistance.value = 0;
    swipeVelocity.value = 0;

    onSwipeStart?.(event);
  };

  const handleTouchMove = (event: TouchEvent) => {
    if (disabled || !isSwipeActive.value) return;

    if (preventDefault) {
      event.preventDefault();
    }

    const touch = event.touches[0];
    currentX = touch.clientX;
    currentY = touch.clientY;

    const deltaX = currentX - startX;
    const deltaY = currentY - startY;
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    const duration = Date.now() - startTime;
    const currentVelocity = distance / duration;

    swipeDistance.value = distance;
    swipeVelocity.value = currentVelocity;

    // Determine direction based on movement
    if (Math.abs(deltaX) > Math.abs(deltaY)) {
      swipeDirection.value = deltaX > 0 ? 'right' : 'left';
    } else {
      swipeDirection.value = deltaY > 0 ? 'down' : 'up';
    }
  };

  const handleTouchEnd = (event: TouchEvent) => {
    if (disabled || !isSwipeActive.value) return;

    if (preventDefault) {
      event.preventDefault();
    }

    const deltaX = currentX - startX;
    const deltaY = currentY - startY;
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    const duration = Date.now() - startTime;
    const currentVelocity = distance / duration;

    isSwipeActive.value = false;

    // Check if it's a valid swipe
    if (distance >= threshold && currentVelocity >= velocity) {
      const swipeEvent: SwipeEvent = {
        direction: swipeDirection.value as any,
        distance,
        velocity: currentVelocity,
        duration,
        startX,
        startY,
        endX: currentX,
        endY: currentY,
        originalEvent: event
      };

      // Check direction constraints
      const isHorizontal = Math.abs(deltaX) > Math.abs(deltaY);
      const isVertical = Math.abs(deltaY) > Math.abs(deltaX);

      if (direction === 'horizontal' && !isHorizontal) return;
      if (direction === 'vertical' && !isVertical) return;

      // Trigger appropriate callback
      switch (swipeDirection.value) {
        case 'left':
          onSwipeLeft?.(swipeEvent);
          break;
        case 'right':
          onSwipeRight?.(swipeEvent);
          break;
        case 'up':
          onSwipeUp?.(swipeEvent);
          break;
        case 'down':
          onSwipeDown?.(swipeEvent);
          break;
      }
    }

    onSwipeEnd?.(event);
  };

  onMounted(() => {
    if (!element.value) return;

    element.value.addEventListener('touchstart', handleTouchStart, { passive: !preventDefault });
    element.value.addEventListener('touchmove', handleTouchMove, { passive: !preventDefault });
    element.value.addEventListener('touchend', handleTouchEnd, { passive: !preventDefault });
  });

  onUnmounted(() => {
    if (!element.value) return;

    element.value.removeEventListener('touchstart', handleTouchStart);
    element.value.removeEventListener('touchmove', handleTouchMove);
    element.value.removeEventListener('touchend', handleTouchEnd);
  });

  return {
    isSwipeActive,
    swipeDirection,
    swipeDistance,
    swipeVelocity
  };
}

/**
 * Composable for mouse swipe gestures (for desktop testing)
 */
export function useMouseSwipeGestures(
  element: Ref<HTMLElement | null>,
  options: SwipeOptions = {}
): SwipeState {
  const {
    threshold = 50,
    velocity = 0.3,
    direction = 'both',
    onSwipeLeft,
    onSwipeRight,
    onSwipeUp,
    onSwipeDown,
    onSwipeStart,
    onSwipeEnd,
    disabled = false,
    preventDefault = true
  } = options;

  const isSwipeActive = ref(false);
  const swipeDirection = ref<string | null>(null);
  const swipeDistance = ref(0);
  const swipeVelocity = ref(0);

  let startX = 0;
  let startY = 0;
  let startTime = 0;
  let currentX = 0;
  let currentY = 0;

  const handleMouseDown = (event: MouseEvent) => {
    if (disabled) return;

    if (preventDefault) {
      event.preventDefault();
    }

    startX = event.clientX;
    startY = event.clientY;
    startTime = Date.now();
    currentX = startX;
    currentY = startY;

    isSwipeActive.value = true;
    swipeDirection.value = null;
    swipeDistance.value = 0;
    swipeVelocity.value = 0;

    onSwipeStart?.(event as any);
  };

  const handleMouseMove = (event: MouseEvent) => {
    if (disabled || !isSwipeActive.value) return;

    if (preventDefault) {
      event.preventDefault();
    }

    currentX = event.clientX;
    currentY = event.clientY;

    const deltaX = currentX - startX;
    const deltaY = currentY - startY;
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    const duration = Date.now() - startTime;
    const currentVelocity = distance / duration;

    swipeDistance.value = distance;
    swipeVelocity.value = currentVelocity;

    // Determine direction based on movement
    if (Math.abs(deltaX) > Math.abs(deltaY)) {
      swipeDirection.value = deltaX > 0 ? 'right' : 'left';
    } else {
      swipeDirection.value = deltaY > 0 ? 'down' : 'up';
    }
  };

  const handleMouseUp = (event: MouseEvent) => {
    if (disabled || !isSwipeActive.value) return;

    if (preventDefault) {
      event.preventDefault();
    }

    const deltaX = currentX - startX;
    const deltaY = currentY - startY;
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    const duration = Date.now() - startTime;
    const currentVelocity = distance / duration;

    isSwipeActive.value = false;

    // Check if it's a valid swipe
    if (distance >= threshold && currentVelocity >= velocity) {
      const swipeEvent: SwipeEvent = {
        direction: swipeDirection.value as any,
        distance,
        velocity: currentVelocity,
        duration,
        startX,
        startY,
        endX: currentX,
        endY: currentY,
        originalEvent: event as any
      };

      // Check direction constraints
      const isHorizontal = Math.abs(deltaX) > Math.abs(deltaY);
      const isVertical = Math.abs(deltaY) > Math.abs(deltaX);

      if (direction === 'horizontal' && !isHorizontal) return;
      if (direction === 'vertical' && !isVertical) return;

      // Trigger appropriate callback
      switch (swipeDirection.value) {
        case 'left':
          onSwipeLeft?.(swipeEvent);
          break;
        case 'right':
          onSwipeRight?.(swipeEvent);
          break;
        case 'up':
          onSwipeUp?.(swipeEvent);
          break;
        case 'down':
          onSwipeDown?.(swipeEvent);
          break;
      }
    }

    onSwipeEnd?.(event as any);
  };

  onMounted(() => {
    if (!element.value) return;

    element.value.addEventListener('mousedown', handleMouseDown);
    element.value.addEventListener('mousemove', handleMouseMove);
    element.value.addEventListener('mouseup', handleMouseUp);
  });

  onUnmounted(() => {
    if (!element.value) return;

    element.value.removeEventListener('mousedown', handleMouseDown);
    element.value.removeEventListener('mousemove', handleMouseMove);
    element.value.removeEventListener('mouseup', handleMouseUp);
  });

  return {
    isSwipeActive,
    swipeDirection,
    swipeDistance,
    swipeVelocity
  };
}

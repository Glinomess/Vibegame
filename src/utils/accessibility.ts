/**
 * Accessibility utilities for the erudit-battle application
 * Provides helpers for ARIA attributes, keyboard navigation, and screen reader support
 */

export interface A11yConfig {
  announceChanges: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  screenReader: boolean;
}

// Default accessibility configuration
export const defaultA11yConfig: A11yConfig = {
  announceChanges: true,
  highContrast: false,
  reducedMotion: false,
  screenReader: false,
};

/**
 * Detect user's accessibility preferences
 */
export function detectA11yPreferences(): A11yConfig {
  if (typeof window === 'undefined') return defaultA11yConfig;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const prefersHighContrast = window.matchMedia('(prefers-contrast: high)').matches;
  
  // Detect screen reader usage (basic detection)
  const screenReader = !!(window.speechSynthesis || window.navigator.userAgent.includes('NVDA') || window.navigator.userAgent.includes('JAWS'));

  return {
    announceChanges: true,
    highContrast: prefersHighContrast,
    reducedMotion: prefersReducedMotion,
    screenReader,
  };
}

/**
 * Generate ARIA live region for announcements
 */
export function createLiveRegion(priority: 'polite' | 'assertive' = 'polite'): HTMLElement {
  const liveRegion = document.createElement('div');
  liveRegion.setAttribute('aria-live', priority);
  liveRegion.setAttribute('aria-atomic', 'true');
  liveRegion.className = 'sr-only';
  document.body.appendChild(liveRegion);
  return liveRegion;
}

/**
 * Announce text to screen readers
 */
export function announceToScreenReader(text: string, priority: 'polite' | 'assertive' = 'polite'): void {
  const liveRegion = createLiveRegion(priority);
  liveRegion.textContent = text;
  
  // Clean up after announcement
  setTimeout(() => {
    if (liveRegion.parentNode) {
      liveRegion.parentNode.removeChild(liveRegion);
    }
  }, 1000);
}

/**
 * Generate accessible button props
 */
export function getAccessibleButtonProps(options: {
  label: string;
  description?: string;
  disabled?: boolean;
  pressed?: boolean;
  expanded?: boolean;
  controls?: string;
}) {
  const props: Record<string, any> = {
    'aria-label': options.label,
    'aria-disabled': options.disabled || false,
  };

  if (options.description) {
    props['aria-describedby'] = options.description;
  }

  if (options.pressed !== undefined) {
    props['aria-pressed'] = options.pressed;
  }

  if (options.expanded !== undefined) {
    props['aria-expanded'] = options.expanded;
  }

  if (options.controls) {
    props['aria-controls'] = options.controls;
  }

  return props;
}

/**
 * Generate accessible form field props
 */
export function getAccessibleFormFieldProps(options: {
  label: string;
  description?: string;
  error?: string;
  required?: boolean;
  invalid?: boolean;
  describedBy?: string[];
}) {
  const describedBy = [
    options.description,
    options.error,
    ...(options.describedBy || [])
  ].filter(Boolean);

  const props: Record<string, any> = {
    'aria-label': options.label,
    'aria-required': options.required || false,
    'aria-invalid': options.invalid || false,
  };

  if (describedBy.length > 0) {
    props['aria-describedby'] = describedBy.join(' ');
  }

  return props;
}

/**
 * Generate accessible table props
 */
export function getAccessibleTableProps(options: {
  caption?: string;
  summary?: string;
}) {
  const props: Record<string, any> = {};

  if (options.caption) {
    props['aria-label'] = options.caption;
  }

  if (options.summary) {
    props['aria-describedby'] = options.summary;
  }

  return props;
}

/**
 * Keyboard navigation helpers
 */
export const KEYBOARD_KEYS = {
  ENTER: 'Enter',
  SPACE: ' ',
  ESCAPE: 'Escape',
  TAB: 'Tab',
  ARROW_UP: 'ArrowUp',
  ARROW_DOWN: 'ArrowDown',
  ARROW_LEFT: 'ArrowLeft',
  ARROW_RIGHT: 'ArrowRight',
  HOME: 'Home',
  END: 'End',
} as const;

/**
 * Handle keyboard navigation for radio groups
 */
export function handleRadioGroupNavigation(
  event: KeyboardEvent,
  options: {
    currentIndex: number;
    totalOptions: number;
    onSelect: (index: number) => void;
    onNavigate?: (index: number) => void;
  }
): boolean {
  const { key } = event;
  const { currentIndex, totalOptions, onSelect, onNavigate } = options;

  switch (key) {
    case KEYBOARD_KEYS.ARROW_UP:
    case KEYBOARD_KEYS.ARROW_LEFT:
      event.preventDefault();
      const prevIndex = currentIndex > 0 ? currentIndex - 1 : totalOptions - 1;
      onNavigate?.(prevIndex);
      onSelect(prevIndex);
      return true;

    case KEYBOARD_KEYS.ARROW_DOWN:
    case KEYBOARD_KEYS.ARROW_RIGHT:
      event.preventDefault();
      const nextIndex = currentIndex < totalOptions - 1 ? currentIndex + 1 : 0;
      onNavigate?.(nextIndex);
      onSelect(nextIndex);
      return true;

    case KEYBOARD_KEYS.SPACE:
    case KEYBOARD_KEYS.ENTER:
      event.preventDefault();
      onSelect(currentIndex);
      return true;

    case KEYBOARD_KEYS.HOME:
      event.preventDefault();
      onNavigate?.(0);
      onSelect(0);
      return true;

    case KEYBOARD_KEYS.END:
      event.preventDefault();
      const lastIndex = totalOptions - 1;
      onNavigate?.(lastIndex);
      onSelect(lastIndex);
      return true;
  }

  return false;
}

/**
 * Enhanced focus management helpers
 */
export function trapFocus(element: HTMLElement): () => void {
  const focusableElements = element.querySelectorAll(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  ) as NodeListOf<HTMLElement>;

  const firstElement = focusableElements[0];
  const lastElement = focusableElements[focusableElements.length - 1];

  function handleTabKey(e: KeyboardEvent) {
    if (e.key !== 'Tab') return;

    if (e.shiftKey) {
      if (document.activeElement === firstElement) {
        lastElement.focus();
        e.preventDefault();
      }
    } else {
      if (document.activeElement === lastElement) {
        firstElement.focus();
        e.preventDefault();
      }
    }
  }

  element.addEventListener('keydown', handleTabKey);

  // Return cleanup function
  return () => {
    element.removeEventListener('keydown', handleTabKey);
  };
}

/**
 * Enhanced keyboard navigation with skip links
 */
export function createSkipLink(targetId: string, text: string = 'Skip to main content'): HTMLAnchorElement {
  const skipLink = document.createElement('a');
  skipLink.href = `#${targetId}`;
  skipLink.textContent = text;
  skipLink.className = 'skip-link sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-neon-blue focus:text-black focus:rounded-lg focus:font-semibold';
  
  skipLink.addEventListener('click', (e) => {
    e.preventDefault();
    const target = document.getElementById(targetId);
    if (target) {
      target.focus();
      target.scrollIntoView({ behavior: 'smooth' });
    }
  });
  
  return skipLink;
}

/**
 * Enhanced focus management with better keyboard navigation
 */
export function manageFocus(options: {
  container: HTMLElement;
  initialFocus?: HTMLElement;
  onEscape?: () => void;
  trapFocus?: boolean;
}): () => void {
  const { container, initialFocus, onEscape, trapFocus = true } = options;
  
  // Focus initial element or first focusable element
  const focusTarget = initialFocus || container.querySelector(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  ) as HTMLElement;
  
  if (focusTarget) {
    focusTarget.focus();
  }
  
  // Set up keyboard event handlers
  function handleKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape' && onEscape) {
      onEscape();
      return;
    }
    
    if (e.key === 'Tab' && trapFocus) {
      const focusableElements = container.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      ) as NodeListOf<HTMLElement>;
      
      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      
      if (e.shiftKey) {
        if (document.activeElement === firstElement) {
          lastElement.focus();
          e.preventDefault();
        }
      } else {
        if (document.activeElement === lastElement) {
          firstElement.focus();
          e.preventDefault();
        }
      }
    }
  }
  
  container.addEventListener('keydown', handleKeyDown);
  
  // Return cleanup function
  return () => {
    container.removeEventListener('keydown', handleKeyDown);
  };
}

/**
 * Enhanced radio group navigation with better accessibility
 */
export function handleEnhancedRadioGroupNavigation(
  event: KeyboardEvent,
  options: {
    currentIndex: number;
    totalOptions: number;
    onSelect: (index: number) => void;
    onNavigate?: (index: number) => void;
    orientation?: 'horizontal' | 'vertical';
  }
): boolean {
  const { currentIndex, totalOptions, onSelect, onNavigate, orientation = 'horizontal' } = options;
  
  let handled = false;
  
  switch (event.key) {
    case 'ArrowRight':
    case 'ArrowDown':
      if (orientation === 'horizontal' && event.key === 'ArrowRight') {
        const nextIndex = (currentIndex + 1) % totalOptions;
        onSelect(nextIndex);
        onNavigate?.(nextIndex);
        handled = true;
      } else if (orientation === 'vertical' && event.key === 'ArrowDown') {
        const nextIndex = (currentIndex + 1) % totalOptions;
        onSelect(nextIndex);
        onNavigate?.(nextIndex);
        handled = true;
      }
      break;
      
    case 'ArrowLeft':
    case 'ArrowUp':
      if (orientation === 'horizontal' && event.key === 'ArrowLeft') {
        const prevIndex = currentIndex === 0 ? totalOptions - 1 : currentIndex - 1;
        onSelect(prevIndex);
        onNavigate?.(prevIndex);
        handled = true;
      } else if (orientation === 'vertical' && event.key === 'ArrowUp') {
        const prevIndex = currentIndex === 0 ? totalOptions - 1 : currentIndex - 1;
        onSelect(prevIndex);
        onNavigate?.(prevIndex);
        handled = true;
      }
      break;
      
    case 'Home':
      onSelect(0);
      onNavigate?.(0);
      handled = true;
      break;
      
    case 'End':
      onSelect(totalOptions - 1);
      onNavigate?.(totalOptions - 1);
      handled = true;
      break;
      
    case ' ':
    case 'Enter':
      onSelect(currentIndex);
      handled = true;
      break;
  }
  
  if (handled) {
    event.preventDefault();
    event.stopPropagation();
  }
  
  return handled;
}

/**
 * Color contrast utilities
 */
export function getContrastRatio(color1: string, color2: string): number {
  // This is a simplified implementation
  // In a real application, you'd want to use a proper color contrast library
  const rgb1 = hexToRgb(color1);
  const rgb2 = hexToRgb(color2);
  
  if (!rgb1 || !rgb2) return 0;

  const luminance1 = getLuminance(rgb1);
  const luminance2 = getLuminance(rgb2);

  const lighter = Math.max(luminance1, luminance2);
  const darker = Math.min(luminance1, luminance2);

  return (lighter + 0.05) / (darker + 0.05);
}

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : null;
}

function getLuminance(rgb: { r: number; g: number; b: number }): number {
  const { r, g, b } = rgb;
  const [rs, gs, bs] = [r, g, b].map(c => {
    c = c / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

/**
 * Check if color combination meets WCAG AA standards
 */
export function meetsWCAGAA(foreground: string, background: string): boolean {
  const ratio = getContrastRatio(foreground, background);
  return ratio >= 4.5;
}

/**
 * Screen reader only class
 */
export const srOnly = 'sr-only absolute w-px h-px p-0 -m-px overflow-hidden whitespace-nowrap border-0';

/**
 * Enhanced screen reader announcements with priority levels
 */
export function announceToScreenReaderEnhanced(
  text: string, 
  priority: 'polite' | 'assertive' | 'off' = 'polite',
  timeout?: number
): void {
  const announcement = document.createElement('div');
  announcement.setAttribute('aria-live', priority);
  announcement.setAttribute('aria-atomic', 'true');
  announcement.className = srOnly;
  announcement.textContent = text;
  
  document.body.appendChild(announcement);
  
  if (timeout) {
    setTimeout(() => {
      document.body.removeChild(announcement);
    }, timeout);
  } else {
    // Remove after a short delay to ensure screen readers have time to process
    setTimeout(() => {
      if (document.body.contains(announcement)) {
        document.body.removeChild(announcement);
      }
    }, 1000);
  }
}

/**
 * Create accessible live region for dynamic content with ID
 */
export function createLiveRegionWithId(id: string, priority: 'polite' | 'assertive' = 'polite'): HTMLElement {
  const region = document.createElement('div');
  region.id = id;
  region.setAttribute('aria-live', priority);
  region.setAttribute('aria-atomic', 'true');
  region.className = srOnly;
  document.body.appendChild(region);
  return region;
}

/**
 * Update live region content
 */
export function updateLiveRegion(id: string, content: string): void {
  const region = document.getElementById(id);
  if (region) {
    region.textContent = content;
  }
}

/**
 * Enhanced ARIA label generator with context
 */
export function getEnhancedAriaLabel(options: {
  label: string;
  description?: string;
  state?: string;
  context?: string;
  disabled?: boolean;
}): string {
  let ariaLabel = options.label;
  
  if (options.state) {
    ariaLabel += `, ${options.state}`;
  }
  
  if (options.context) {
    ariaLabel += `, ${options.context}`;
  }
  
  if (options.disabled) {
    ariaLabel += ', disabled';
  }
  
  if (options.description) {
    ariaLabel += `, ${options.description}`;
  }
  
  return ariaLabel;
}

/**
 * Create accessible button with enhanced ARIA attributes
 */
export function createAccessibleButton(options: {
  text: string;
  description?: string;
  state?: 'pressed' | 'expanded' | 'selected';
  disabled?: boolean;
  controls?: string;
  onClick: () => void;
}): HTMLButtonElement {
  const button = document.createElement('button');
  button.textContent = options.text;
  button.type = 'button';
  
  // Enhanced ARIA attributes
  button.setAttribute('aria-label', getEnhancedAriaLabel({
    label: options.text,
    description: options.description,
    state: options.state,
    disabled: options.disabled
  }));
  
  if (options.state === 'pressed') {
    button.setAttribute('aria-pressed', 'true');
  } else if (options.state === 'expanded') {
    button.setAttribute('aria-expanded', 'true');
  } else if (options.state === 'selected') {
    button.setAttribute('aria-selected', 'true');
  }
  
  if (options.disabled) {
    button.disabled = true;
    button.setAttribute('aria-disabled', 'true');
  }
  
  if (options.controls) {
    button.setAttribute('aria-controls', options.controls);
  }
  
  button.addEventListener('click', options.onClick);
  
  return button;
}
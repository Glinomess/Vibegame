/**
 * Offline Detection and Management
 * 
 * Provides utilities for detecting offline state, managing reconnection,
 * and handling offline-specific functionality.
 */

import { ref, computed, onMounted, onUnmounted } from 'vue';

// Global offline state
const isOffline = ref(!navigator.onLine);
const isReconnecting = ref(false);
const lastOnlineTime = ref<Date | null>(null);
const reconnectAttempts = ref(0);
const maxReconnectAttempts = 5;

// Connection quality indicators
const connectionQuality = ref<'good' | 'poor' | 'offline'>('good');
const lastPingTime = ref<number>(0);

/**
 * Initialize offline detection
 */
export function initOfflineDetection() {
  // Listen for online/offline events
  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
  
  // Periodic connection check
  const connectionCheckInterval = setInterval(checkConnection, 10000);
  
  // Cleanup function
  return () => {
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
    clearInterval(connectionCheckInterval);
  };
}

/**
 * Handle online event
 */
function handleOnline() {
  console.log('Connection restored');
  isOffline.value = false;
  isReconnecting.value = false;
  lastOnlineTime.value = new Date();
  reconnectAttempts.value = 0;
  connectionQuality.value = 'good';
  
  // Emit custom event for components to listen
  window.dispatchEvent(new CustomEvent('connectionRestored', {
    detail: { timestamp: Date.now() }
  }));
}

/**
 * Handle offline event
 */
function handleOffline() {
  console.log('Connection lost');
  isOffline.value = true;
  connectionQuality.value = 'offline';
  
  // Emit custom event for components to listen
  window.dispatchEvent(new CustomEvent('connectionLost', {
    detail: { timestamp: Date.now() }
  }));
}

/**
 * Check connection quality with ping
 */
async function checkConnection() {
  if (isOffline.value) {
    // Try to reconnect
    await attemptReconnection();
    return;
  }
  
  try {
    const startTime = performance.now();
    const response = await fetch('/', { 
      method: 'HEAD', 
      cache: 'no-cache',
      signal: AbortSignal.timeout(3000)
    });
    
    const pingTime = performance.now() - startTime;
    lastPingTime.value = pingTime;
    
    if (response.ok) {
      if (pingTime > 2000) {
        connectionQuality.value = 'poor';
      } else {
        connectionQuality.value = 'good';
      }
    } else {
      connectionQuality.value = 'poor';
    }
  } catch (error) {
    console.warn('Connection check failed:', error);
    connectionQuality.value = 'poor';
  }
}

/**
 * Attempt to reconnect
 */
async function attemptReconnection() {
  if (isReconnecting.value || reconnectAttempts.value >= maxReconnectAttempts) {
    return;
  }
  
  isReconnecting.value = true;
  reconnectAttempts.value++;
  
  console.log(`Reconnection attempt ${reconnectAttempts.value}/${maxReconnectAttempts}`);
  
  try {
    const response = await fetch('/', { 
      method: 'HEAD', 
      cache: 'no-cache',
      signal: AbortSignal.timeout(5000)
    });
    
    if (response.ok) {
      handleOnline();
    } else {
      throw new Error('Server responded with error');
    }
  } catch (error) {
    console.warn('Reconnection failed:', error);
    
    // Retry with exponential backoff
    const delay = Math.min(1000 * Math.pow(2, reconnectAttempts.value - 1), 30000);
    setTimeout(() => {
      isReconnecting.value = false;
      attemptReconnection();
    }, delay);
  }
}

/**
 * Force reconnection attempt
 */
export async function forceReconnect() {
  reconnectAttempts.value = 0;
  await attemptReconnection();
}

/**
 * Get offline status
 */
export function useOfflineStatus() {
  return {
    isOffline: computed(() => isOffline.value),
    isReconnecting: computed(() => isReconnecting.value),
    connectionQuality: computed(() => connectionQuality.value),
    lastOnlineTime: computed(() => lastOnlineTime.value),
    reconnectAttempts: computed(() => reconnectAttempts.value),
    maxReconnectAttempts: computed(() => maxReconnectAttempts),
    lastPingTime: computed(() => lastPingTime.value),
    forceReconnect
  };
}

/**
 * Check if current route should work offline
 */
export function isOfflineCompatibleRoute(route: string): boolean {
  const offlineRoutes = ['/', '/create', '/lobby', '/room/:code/join'];
  
  // Check exact matches first
  if (offlineRoutes.includes(route)) {
    return true;
  }
  
  // Check dynamic routes (like /room/:code/join)
  return offlineRoutes.some(offlineRoute => {
    const pattern = offlineRoute.replace(/:[\w]+/g, '[^/]+');
    const regex = new RegExp(`^${pattern}$`);
    return regex.test(route);
  });
}

/**
 * Get offline message based on current state
 */
export function getOfflineMessage(): string {
  if (isReconnecting.value) {
    return `Переподключение... (${reconnectAttempts.value}/${maxReconnectAttempts})`;
  }
  
  if (isOffline.value) {
    return 'Нет подключения к интернету';
  }
  
  if (connectionQuality.value === 'poor') {
    return 'Медленное подключение';
  }
  
  return '';
}

/**
 * Setup offline detection in Vue component
 */
export function setupOfflineDetection() {
  const cleanup = initOfflineDetection();
  
  onMounted(() => {
    // Initial connection check
    checkConnection();
  });
  
  onUnmounted(() => {
    cleanup();
  });
  
  return useOfflineStatus();
}

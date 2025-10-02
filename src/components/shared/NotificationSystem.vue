<template>
  <div class="notification-system" :class="systemClasses">
    <!-- Notifications container -->
    <div class="notifications-container" :class="containerClasses">
      <AnimatedNotification
        v-for="notification in notifications"
        :key="notification.id"
        v-bind="notification"
        @close="removeNotification(notification.id)"
        @retry="handleRetry(notification)"
        @dismiss="removeNotification(notification.id)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, provide } from 'vue';
import AnimatedNotification from './AnimatedNotification.vue';

interface Notification {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info' | 'loading';
  variant?: 'default' | 'neon' | 'minimal' | 'elevated';
  position?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' | 'top-center' | 'bottom-center';
  size?: 'sm' | 'md' | 'lg';
  title?: string;
  message?: string;
  showIcon?: boolean;
  showClose?: boolean;
  showActions?: boolean;
  showRetry?: boolean;
  showDismiss?: boolean;
  showProgress?: boolean;
  showEffects?: boolean;
  showRipple?: boolean;
  showGlow?: boolean;
  showParticles?: boolean;
  animated?: boolean;
  autoDismiss?: boolean;
  dismissDelay?: number;
  particleCount?: number;
  ariaLabel?: string;
  closeAriaLabel?: string;
  class?: string;
  onRetry?: () => void;
  onClose?: () => void;
  onDismiss?: () => void;
}

interface Props {
  position?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' | 'top-center' | 'bottom-center';
  maxNotifications?: number;
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  position: 'top-right',
  maxNotifications: 5,
  class: ''
});

const emit = defineEmits<{
  'notification-added': [notification: Notification];
  'notification-removed': [id: string];
  'notification-retry': [notification: Notification];
}>();

// State
const notifications = ref<Notification[]>([]);

// System classes
const systemClasses = computed(() => [
  'fixed',
  'z-50',
  'pointer-events-none',
  props.class
]);

// Container classes
const containerClasses = computed(() => {
  const baseClasses = [
    'flex',
    'flex-col',
    'space-y-2',
    'pointer-events-auto'
  ];
  
  const positionClasses = {
    'top-right': 'top-4 right-4',
    'top-left': 'top-4 left-4',
    'bottom-right': 'bottom-4 right-4',
    'bottom-left': 'bottom-4 left-4',
    'top-center': 'top-4 left-1/2 transform -translate-x-1/2',
    'bottom-center': 'bottom-4 left-1/2 transform -translate-x-1/2'
  };
  
  return [...baseClasses, positionClasses[props.position]];
});

// Add notification
const addNotification = (notification: Omit<Notification, 'id'>) => {
  const id = `notification-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  
  const newNotification: Notification = {
    id,
    position: props.position,
    ...notification
  };
  
  // Remove oldest notification if max reached
  if (notifications.value.length >= props.maxNotifications) {
    notifications.value.shift();
  }
  
  notifications.value.push(newNotification);
  emit('notification-added', newNotification);
  
  return id;
};

// Remove notification
const removeNotification = (id: string) => {
  const index = notifications.value.findIndex(n => n.id === id);
  if (index > -1) {
    const notification = notifications.value[index];
    notifications.value.splice(index, 1);
    emit('notification-removed', id);
    
    // Call onClose callback
    if (notification.onClose) {
      notification.onClose();
    }
  }
};

// Handle retry
const handleRetry = (notification: Notification) => {
  emit('notification-retry', notification);
  
  if (notification.onRetry) {
    notification.onRetry();
  }
};

// Clear all notifications
const clearAll = () => {
  notifications.value.forEach(notification => {
    if (notification.onClose) {
      notification.onClose();
    }
  });
  notifications.value = [];
};

// Clear notifications by type
const clearByType = (type: Notification['type']) => {
  const toRemove = notifications.value.filter(n => n.type === type);
  toRemove.forEach(notification => {
    removeNotification(notification.id);
  });
};

// Success notification
const success = (message: string, options: Partial<Notification> = {}) => {
  return addNotification({
    type: 'success',
    message,
    ...options
  });
};

// Error notification
const error = (message: string, options: Partial<Notification> = {}) => {
  return addNotification({
    type: 'error',
    message,
    showRetry: true,
    ...options
  });
};

// Warning notification
const warning = (message: string, options: Partial<Notification> = {}) => {
  return addNotification({
    type: 'warning',
    message,
    ...options
  });
};

// Info notification
const info = (message: string, options: Partial<Notification> = {}) => {
  return addNotification({
    type: 'info',
    message,
    ...options
  });
};

// Loading notification
const loading = (message: string, options: Partial<Notification> = {}) => {
  return addNotification({
    type: 'loading',
    message,
    autoDismiss: false,
    showClose: false,
    ...options
  });
};

// Neon notification
const neon = (message: string, options: Partial<Notification> = {}) => {
  return addNotification({
    type: 'info',
    variant: 'neon',
    message,
    showGlow: true,
    showParticles: true,
    particleCount: 8,
    ...options
  });
};

// Provide notification system to child components
provide('notificationSystem', {
  addNotification,
  removeNotification,
  success,
  error,
  warning,
  info,
  loading,
  neon,
  clearAll,
  clearByType
});

// Expose methods
defineExpose({
  addNotification,
  removeNotification,
  success,
  error,
  warning,
  info,
  loading,
  neon,
  clearAll,
  clearByType
});
</script>

<style scoped>
/* Notification system positioning */
.notification-system {
  /* Ensure proper stacking context */
  isolation: isolate;
}

/* Responsive adjustments */
@media (max-width: 640px) {
  .notifications-container {
    left: 1rem;
    right: 1rem;
    transform: none;
  }
}

/* High contrast mode support */
@media (prefers-contrast: high) {
  .notifications-container {
    border: 1px solid currentColor;
  }
}
</style>

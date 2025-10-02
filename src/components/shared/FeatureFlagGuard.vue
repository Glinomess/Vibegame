<template>
  <div v-if="isEnabled">
    <slot />
  </div>
  <div v-else-if="showFallback" class="feature-disabled">
    <div class="bg-gray-100 dark:bg-gray-800 rounded-lg p-4 text-center">
      <div class="text-gray-500 dark:text-gray-400 mb-2">
        <svg class="w-8 h-8 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
        </svg>
        <p class="text-sm font-medium">{{ fallbackMessage }}</p>
        <p v-if="showDetails" class="text-xs text-gray-400 mt-1">
          This feature is currently disabled
        </p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { isFeatureEnabled } from '@/utils/feature-flags';

interface Props {
  feature: string;
  fallbackMessage?: string;
  showFallback?: boolean;
  showDetails?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  fallbackMessage: 'This feature is temporarily unavailable',
  showFallback: true,
  showDetails: false,
});

const isEnabled = computed(() => {
  return isFeatureEnabled(props.feature as any);
});
</script>

<style scoped>
.feature-disabled {
  opacity: 0.7;
}
</style>

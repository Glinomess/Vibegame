<template>
  <div class="flex items-center gap-2" role="status" aria-live="polite" :aria-label="`Connection status: ${statusText}${details ? ', ' + details : ''}`">
    <div 
      class="h-2 w-2 rounded-full transition-colors duration-300"
      :class="{
        'bg-green-500': isConnected,
        'bg-yellow-500': isConnecting,
        'bg-red-500': !isConnected && !isConnecting
      }"
      aria-hidden="true"
    ></div>
    <span class="text-sm font-medium" :class="{
      'text-green-600': isConnected,
      'text-yellow-600': isConnecting,
      'text-red-600': !isConnected && !isConnecting
    }">
      {{ statusText }}
    </span>
    <div v-if="showDetails && details" class="text-xs text-gray-500 ml-2">
      {{ details }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

interface Props {
  status: 'connecting' | 'connected' | 'disconnected'
  reconnectAttempts?: number
  maxAttempts?: number
  showDetails?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  showDetails: false,
  reconnectAttempts: 0,
  maxAttempts: 5
})

const isConnected = computed(() => props.status === 'connected')
const isConnecting = computed(() => props.status === 'connecting')

const statusText = computed(() => {
  switch (props.status) {
    case 'connected':
      return t('host.connectionStatus.connected')
    case 'connecting':
      return t('host.connectionStatus.connecting')
    case 'disconnected':
      return t('host.connectionStatus.disconnected')
    default:
      return t('host.connectionStatus.unknown')
  }
})

const details = computed(() => {
  if (props.status === 'connecting' && props.reconnectAttempts > 0) {
    return `${t('host.connectionStatus.attempt')} ${props.reconnectAttempts}/${props.maxAttempts}`
  }
  return ''
})
</script>

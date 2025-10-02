<template>
  <div class="flex gap-2" role="group" aria-label="Round controls">
    <button 
      class="px-3 py-2 bg-emerald-600 text-white rounded hover:bg-emerald-700 focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 transition-colors" 
      @click="$emit('start')"
      :aria-label="t('host.roundController.start')"
    >
      {{ t('host.roundController.start') }}
    </button>
    <button 
      class="px-3 py-2 bg-sky-600 text-white rounded hover:bg-sky-700 focus:ring-2 focus:ring-sky-500 focus:ring-offset-2 transition-colors" 
      @click="$emit('tick')"
      :aria-label="t('host.roundController.tick')"
    >
      {{ t('host.roundController.tick') }}
    </button>
    <button 
      class="px-3 py-2 bg-rose-600 text-white rounded hover:bg-rose-700 focus:ring-2 focus:ring-rose-500 focus:ring-offset-2 transition-colors" 
      @click="$emit('finish')"
      :aria-label="t('host.roundController.finish')"
    >
      {{ t('host.roundController.finish') }}
    </button>
  </div>
</template>
<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

defineEmits<{ (e:'start'):void; (e:'tick'):void; (e:'finish'):void }>();
</script>


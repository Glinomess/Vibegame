import { computed, ref, watch } from 'vue';
import { useCurrentMessages, useLocaleStore } from '@/i18n/locale';
import { resolveLocalizedText } from '@/utils/i18nHelpers';

export interface RoundProps {
  roundId: string;
  remainingMs?: number;
}

export function useRoundLogic<T extends RoundProps>(
  props: T,
  roundType: string,
  emit: (event: string, ...args: any[]) => void
) {
  const locale = useLocaleStore();
  const messages = useCurrentMessages();

  const roundStrings = computed(() => {
    const roundMessages = messages.value.round as any;
    return roundMessages[roundType] || {};
  });
  
  const actions = computed(() => messages.value.actions);

  // Common form state
  const formData = ref<Record<string, any>>({});
  const isSubmitting = ref(false);

  // Reset form when round changes
  watch(
    () => props.roundId,
    () => {
      formData.value = {};
      isSubmitting.value = false;
    },
  );

  // Common submit handler
  function handleSubmit(payload: any) {
    if (isSubmitting.value) return;
    
    isSubmitting.value = true;
    emit('answerSubmit', {
      ...payload,
      roundId: props.roundId,
    });
    
    // Reset submitting state after a short delay
    setTimeout(() => {
      isSubmitting.value = false;
    }, 100);
  }

  // Common ready handler
  function handleReady() {
    emit('ready');
  }

  // Helper for localized text
  function getLocalizedText(text: any, fallback?: string) {
    return resolveLocalizedText(text, locale.locale) || fallback || '';
  }

  // Helper for localized arrays
  function getLocalizedArray(items: Record<string, string[]>, fallback?: string[]) {
    const localized = items[locale.locale];
    if (localized && localized.length) return localized;
    const fallbackLocale = locale.locale === 'ru' ? 'en' : 'ru';
    const fallbackItems = items[fallbackLocale];
    return fallbackItems ?? fallback ?? [];
  }

  return {
    locale,
    messages,
    roundStrings,
    actions,
    formData,
    isSubmitting,
    handleSubmit,
    handleReady,
    getLocalizedText,
    getLocalizedArray,
  };
}

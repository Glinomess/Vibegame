import type { LocalizedText } from '@/validators/questionSchemas';
import { useLocaleStore } from '@/i18n/locale';
import { computed } from 'vue';

export function useResolvedText(text?: LocalizedText, fallback = '') {
  const locale = useLocaleStore();
  return computed(() => resolveLocalizedText(text, locale.locale, fallback));
}

export function resolveLocalizedText(
  text: LocalizedText | undefined,
  locale: 'ru' | 'en',
  fallback = '',
): string {
  if (!text) return fallback;
  if (text[locale]) return text[locale] as string;
  const alternate = locale === 'ru' ? text.en : text.ru;
  return alternate ?? fallback;
}

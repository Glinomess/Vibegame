import { defineStore } from 'pinia';
import { computed } from 'vue';
import enMessages from './en.json';
import ruMessages from './ru.json';

export type SupportedLocale = 'en' | 'ru';

export type LocaleMessages = typeof enMessages;

const messageMap: Record<SupportedLocale, LocaleMessages> = {
  en: enMessages,
  ru: ruMessages,
};

export const useLocaleStore = defineStore('locale', {
  state: () => ({
    locale: 'en' as SupportedLocale,
  }),
  getters: {
    messages: (state): LocaleMessages => messageMap[state.locale],
    isRu: (state): boolean => state.locale === 'ru',
    isEn: (state): boolean => state.locale === 'en',
  },
  actions: {
    initialize() {
      this.applyLocale(this.locale);
    },
    setLocale(locale: SupportedLocale) {
      if (this.locale === locale) return;
      this.locale = locale;
      this.applyLocale(locale);
    },
    toggleLocale() {
      this.setLocale(this.locale === 'en' ? 'ru' : 'en');
    },
    applyLocale(locale: SupportedLocale) {
      document.documentElement.lang = locale;
      document.title = messageMap[locale].app.title;
    },
  },
});

export function useCurrentMessages() {
  const store = useLocaleStore();
  return computed(() => store.messages);
}

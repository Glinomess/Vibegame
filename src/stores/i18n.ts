import { defineStore } from 'pinia';
// No Vue imports needed for this store
import ru from '@/i18n/ru.json';
import en from '@/i18n/en.json';

type Locale = 'ru' | 'en';

const translations = {
  ru,
  en
};

export const useI18nStore = defineStore('i18n', {
  state: () => ({ 
    currentLocale: 'ru' as Locale,
    fallbackLocale: 'en' as Locale
  }),
  
  getters: {
    t: (state) => (key: string, params?: Record<string, any>): string => {
      const keys = key.split('.');
      let value: any = translations[state.currentLocale];
      
      // Navigate through nested keys
      for (const k of keys) {
        if (value && typeof value === 'object' && k in value) {
          value = value[k];
        } else {
          // Fallback to English
          value = translations[state.fallbackLocale];
          for (const k of keys) {
            if (value && typeof value === 'object' && k in value) {
              value = value[k];
            } else {
              return key; // Return key if not found
            }
          }
          break;
        }
      }
      
      if (typeof value !== 'string') {
        return key;
      }
      
      // Replace parameters
      if (params) {
        return value.replace(/\{(\w+)\}/g, (match, param) => {
          return params[param]?.toString() || match;
        });
      }
      
      return value;
    },
    
    availableLocales: () => [
      { code: 'ru', name: 'Русский', flag: '🇷🇺' },
      { code: 'en', name: 'English', flag: '🇺🇸' }
    ]
  },
  
  actions: {
    setLocale(locale: Locale) {
      this.currentLocale = locale;
      localStorage.setItem('erudit-locale', locale);
    },
    
    loadLocale() {
      const saved = localStorage.getItem('erudit-locale') as Locale;
      if (saved && (saved === 'ru' || saved === 'en')) {
        this.currentLocale = saved;
      }
    }
  }
});


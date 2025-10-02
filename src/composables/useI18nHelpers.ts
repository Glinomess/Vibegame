import { computed, ref } from 'vue';
import { useCurrentMessages, useLocaleStore } from '@/i18n/locale';
import { resolveLocalizedText } from '@/utils/i18nHelpers';

/**
 * Localized text type
 */
export type LocalizedText = string | Record<string, string> | string[];

/**
 * I18n context for better error handling
 */
export interface I18nContext {
  component: string;
  key: string;
  fallback?: string;
}

/**
 * Enhanced i18n composable with better error handling and utilities
 */
export function useI18nHelpers(component: string = 'unknown') {
  const locale = useLocaleStore();
  const messages = useCurrentMessages();

  /**
   * Get localized text with fallback and error handling
   */
  function getLocalizedText(
    text: LocalizedText,
    fallback?: string,
    context?: Partial<I18nContext>
  ): string {
    try {
      const result = resolveLocalizedText(text, locale.locale);
      if (result) return result;
      
      // Try fallback locale
      const fallbackLocale = locale.locale === 'ru' ? 'en' : 'ru';
      const fallbackResult = resolveLocalizedText(text, fallbackLocale);
      if (fallbackResult) return fallbackResult;
      
      // Use provided fallback or default
      return fallback || String(text) || 'Missing translation';
    } catch (error) {
      console.warn(`I18n error in ${component}:`, {
        text,
        locale: locale.locale,
        error,
        context,
      });
      return fallback || String(text) || 'Translation error';
    }
  }

  /**
   * Get localized array with fallback
   */
  function getLocalizedArray(
    items: Record<string, string[]>,
    fallback: string[] = [],
    context?: Partial<I18nContext>
  ): string[] {
    try {
      const localized = items[locale.locale];
      if (localized && localized.length) return localized;
      
      // Try fallback locale
      const fallbackLocale = locale.locale === 'ru' ? 'en' : 'ru';
      const fallbackResult = items[fallbackLocale];
      if (fallbackResult && fallbackResult.length) return fallbackResult;
      
      return fallback;
    } catch (error) {
      console.warn(`I18n array error in ${component}:`, {
        items,
        locale: locale.locale,
        error,
        context,
      });
      return fallback;
    }
  }

  /**
   * Get localized object with fallback
   */
  function getLocalizedObject<T extends Record<string, any>>(
    obj: Record<string, T>,
    fallback?: T,
    context?: Partial<I18nContext>
  ): T | undefined {
    try {
      const localized = obj[locale.locale];
      if (localized) return localized;
      
      // Try fallback locale
      const fallbackLocale = locale.locale === 'ru' ? 'en' : 'ru';
      const fallbackResult = obj[fallbackLocale];
      if (fallbackResult) return fallbackResult;
      
      return fallback;
    } catch (error) {
      console.warn(`I18n object error in ${component}:`, {
        obj,
        locale: locale.locale,
        error,
        context,
      });
      return fallback;
    }
  }

  /**
   * Get message by path with fallback
   */
  function getMessage(
    path: string,
    fallback?: string,
    context?: Partial<I18nContext>
  ): string {
    try {
      const keys = path.split('.');
      let current: any = messages.value;
      
      for (const key of keys) {
        if (current && typeof current === 'object' && key in current) {
          current = current[key];
        } else {
          throw new Error(`Key not found: ${key} in path: ${path}`);
        }
      }
      
      if (typeof current === 'string') {
        return current;
      }
      
      throw new Error(`Value is not a string at path: ${path}`);
    } catch (error) {
      console.warn(`Message error in ${component}:`, {
        path,
        locale: locale.locale,
        error,
        context,
      });
      return fallback || path;
    }
  }

  /**
   * Get round-specific messages
   */
  function getRoundMessages(roundType: string) {
    return computed(() => {
      try {
        const roundMessages = messages.value.round as any;
        return roundMessages[roundType] || {};
      } catch (error) {
        console.warn(`Round messages error in ${component}:`, {
          roundType,
          locale: locale.locale,
          error,
        });
        return {};
      }
    });
  }

  /**
   * Get action messages
   */
  function getActionMessages() {
    return computed(() => {
      try {
        return messages.value.actions || {};
      } catch (error) {
        console.warn(`Action messages error in ${component}:`, {
          locale: locale.locale,
          error,
        });
        return {};
      }
    });
  }

  /**
   * Get common messages
   */
  function getCommonMessages() {
    return computed(() => {
      try {
        return messages.value.common || {};
      } catch (error) {
        console.warn(`Common messages error in ${component}:`, {
          locale: locale.locale,
          error,
        });
        return {};
      }
    });
  }

  /**
   * Format message with parameters
   */
  function formatMessage(
    template: string,
    params: Record<string, any> = {},
    context?: Partial<I18nContext>
  ): string {
    try {
      return template.replace(/\{(\w+)\}/g, (match, key) => {
        return params[key] !== undefined ? String(params[key]) : match;
      });
    } catch (error) {
      console.warn(`Format message error in ${component}:`, {
        template,
        params,
        error,
        context,
      });
      return template;
    }
  }

  /**
   * Pluralize message
   */
  function pluralize(
    count: number,
    singular: string,
    plural: string,
    context?: Partial<I18nContext>
  ): string {
    try {
      // Simple pluralization for Russian and English
      if (locale.locale === 'ru') {
        // Russian pluralization rules
        if (count % 10 === 1 && count % 100 !== 11) {
          return singular;
        } else if ([2, 3, 4].includes(count % 10) && ![12, 13, 14].includes(count % 100)) {
          return plural;
        } else {
          return plural;
        }
      } else {
        // English pluralization
        return count === 1 ? singular : plural;
      }
    } catch (error) {
      console.warn(`Pluralization error in ${component}:`, {
        count,
        singular,
        plural,
        locale: locale.locale,
        error,
        context,
      });
      return count === 1 ? singular : plural;
    }
  }

  /**
   * Get current locale info
   */
  const localeInfo = computed(() => ({
    current: locale.locale,
    isRussian: locale.locale === 'ru',
    isEnglish: locale.locale === 'en',
    direction: locale.locale === 'ru' ? 'ltr' : 'ltr', // Both are LTR
  }));

  /**
   * Change locale
   */
  function changeLocale(newLocale: string) {
    try {
      locale.setLocale(newLocale);
    } catch (error) {
      console.error(`Locale change error in ${component}:`, {
        newLocale,
        currentLocale: locale.locale,
        error,
      });
    }
  }

  return {
    // State
    locale: locale.locale,
    messages,
    localeInfo,

    // Core functions
    getLocalizedText,
    getLocalizedArray,
    getLocalizedObject,
    getMessage,
    formatMessage,
    pluralize,

    // Specialized getters
    getRoundMessages,
    getActionMessages,
    getCommonMessages,

    // Actions
    changeLocale,
  };
}

/**
 * Composable for round-specific i18n
 */
export function useRoundI18n(roundType: string, component: string = 'round') {
  const i18n = useI18nHelpers(component);
  const roundMessages = i18n.getRoundMessages(roundType);
  const actionMessages = i18n.getActionMessages();

  return {
    ...i18n,
    roundMessages,
    actionMessages,
  };
}

/**
 * Composable for form-specific i18n
 */
export function useFormI18n(component: string = 'form') {
  const i18n = useI18nHelpers(component);
  const commonMessages = i18n.getCommonMessages();

  return {
    ...i18n,
    commonMessages,
  };
}

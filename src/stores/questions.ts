import { defineStore } from 'pinia';
import { apiFetch } from '@/utils/api';

export interface QuestionRecord {
  id: string;
  type: string;
  locale: string;
  category: string;
  difficulty: number;
  payload: Record<string, unknown>;
  source?: string | null;
  tags?: string[];
}

interface QuestionsState {
  byType: Record<string, QuestionRecord[]>;
  loading: boolean;
  error: string | null;
}

export const useQuestionStore = defineStore('questions', {
  state: (): QuestionsState => ({
    byType: {},
    loading: false,
    error: null,
  }),
  actions: {
    reset() {
      this.byType = {};
      this.loading = false;
      this.error = null;
    },
    setQuestions(type: string, items: QuestionRecord[]) {
      this.byType = {
        ...this.byType,
        [type]: items,
      };
    },
    getQuestions(type: string) {
      return this.byType[type] ?? [];
    },
    async fetchByType(type: string, locale?: string, packId?: string) {
      this.loading = true;
      this.error = null;
      try {
        const params = new URLSearchParams();
        params.set('type', type);
        
        // Принудительно требуем locale для предотвращения смешанных языков
        if (locale) {
          params.set('locale', locale);
          console.log(`🌍 Fetching ${type} questions for locale: ${locale}`);
        } else {
          console.warn('⚠️ No locale provided for question fetch - this may cause mixed languages!');
        }
        
        if (packId) params.set('packId', packId);
        const data = await apiFetch<QuestionRecord[]>(`/api/questions?${params.toString()}`);
        this.setQuestions(type, data);
        
        // Логируем результат для отладки
        console.log(`✅ Loaded ${data.length} ${type} questions for locale: ${locale || 'none'}`);
      } catch (error: any) {
        this.error = error?.body?.error ?? error?.message ?? 'Не удалось загрузить вопросы';
        throw error;
      } finally {
        this.loading = false;
      }
    },
    async ensureTypes(types: string[], locale?: string, packId?: string) {
      for (const type of types) {
        if (!this.byType[type]) {
          await this.fetchByType(type, locale, packId);
        }
      }
    },
  },
});

import { defineStore } from 'pinia';
import { apiFetch } from '@/utils/api';
import { createApiContext, apiGetWithContext, useStoreOperations } from '@/utils/api-helpers';

export interface PackRecord {
  id: string;
  packId: string;
  name: string;
  description?: string;
  locale: string;
  category: string;
  difficulty: number;
  tags: string[];
  status: string;
  questionCount?: number;
  rounds?: RoundConfig[];
  createdAt: string;
  updatedAt: string;
}

export interface RoundConfig {
  id: string;
  type: 'BLITZ' | 'FACT_MYTH' | 'TIMELINE' | 'MELODY' | 'ODD_ONE_OUT' | 'COMMON_LINK' | 'GEOMAP' | 'FINAL' | 'SCENE';
  name: string;
  description?: string;
  duration: number;
  visualConfig?: VisualConfig;
  questions: QuestionConfig[];
}

export interface VisualConfig {
  theme?: 'neon' | 'classic' | 'modern' | 'retro';
  animations?: boolean;
  effects?: {
    glow?: boolean;
    particles?: boolean;
    transitions?: boolean;
  };
  colors?: {
    primary?: string;
    secondary?: string;
    accent?: string;
  };
}

export interface QuestionConfig {
  id: string;
  content: any;
  answer?: any;
  points?: number;
  timeLimit?: number;
}

interface PackState {
  packs: PackRecord[];
  selectedPackId: string | null;
  selectedRoundIndex: number | null;
  loading: boolean;
  error: string | null;
  lastUpdated: number | null;
}

export const usePackStore = defineStore('pack', {
  state: (): PackState => ({
    packs: [],
    selectedPackId: null,
    selectedRoundIndex: null,
    loading: false,
    error: null,
    lastUpdated: null,
  }),
  
  getters: {
    selectedPack: (state) => {
      return state.packs.find(pack => pack.packId === state.selectedPackId) || null;
    },
    
    selectedRound: (state) => {
      const pack = state.packs.find(pack => pack.packId === state.selectedPackId);
      if (!pack || !pack.rounds || state.selectedRoundIndex === null) {
        return null;
      }
      return pack.rounds[state.selectedRoundIndex] || null;
    },
    
    availableRounds: (state) => {
      const pack = state.packs.find(pack => pack.packId === state.selectedPackId);
      return pack?.rounds || [];
    },
    
    availablePacks: (state) => {
      return state.packs;
    },
    
    isStale: (state) => {
      if (!state.lastUpdated) return true;
      const now = Date.now();
      const staleThreshold = 5 * 60 * 1000; // 5 minutes
      return now - state.lastUpdated > staleThreshold;
    }
  },
  
  actions: {
    reset() {
      this.packs = [];
      this.selectedPackId = null;
      this.selectedRoundIndex = null;
      this.loading = false;
      this.error = null;
      this.lastUpdated = null;
    },
    
    setLoading(loading: boolean) {
      this.loading = loading;
    },
    
    setError(error: string | null) {
      this.error = error;
    },
    
    clearError() {
      this.error = null;
    },
    
    setLastUpdated(timestamp: number) {
      this.lastUpdated = timestamp;
    },
    
    setPacks(packs: PackRecord[]) {
      this.packs = packs;
    },
    
    setSelectedPack(packId: string | null) {
      this.selectedPackId = packId;
      this.selectedRoundIndex = null; // Reset round selection when pack changes
    },
    
    selectPack(packId: string | null) {
      this.setSelectedPack(packId);
    },
    
    setSelectedRound(roundIndex: number | null) {
      this.selectedRoundIndex = roundIndex;
    },
    
    async fetchPacks(filters: {
      locale?: string;
      category?: string;
      difficulty?: number;
      status?: string;
      search?: string;
    } = {}) {
      this.setLoading(true);
      this.clearError();
      
      try {
        const params = new URLSearchParams();
        if (filters.locale) params.set('locale', filters.locale);
        if (filters.category) params.set('category', filters.category);
        if (filters.difficulty !== undefined) params.set('difficulty', filters.difficulty.toString());
        if (filters.status) params.set('status', filters.status);
        if (filters.search) params.set('search', filters.search);
        
        const context = createApiContext('fetch-packs', 'pack-store');
        const data = await apiGetWithContext<{ packs: PackRecord[]; total: number; pages: number }>(
          `/api/pack-catalog?${params.toString()}`,
          context
        );
        
        this.setPacks(data.packs);
        this.setLastUpdated(Date.now());
      } catch (error: any) {
        const errorMessage = error?.body?.error ?? error?.message ?? 'Не удалось загрузить паки';
        this.setError(errorMessage);
        throw error;
      } finally {
        this.setLoading(false);
      }
    },
    
    async loadPacks(filters: {
      locale?: string;
      category?: string;
      difficulty?: number;
      status?: string;
      search?: string;
    } = {}) {
      return this.fetchPacks(filters);
    },
    
    async fetchPackById(packId: string) {
      this.loading = true;
      this.error = null;
      
      try {
        const pack = await apiFetch<PackRecord>(`/api/pack-catalog/${packId}`);
        
        // Update or add the pack to the list
        const existingIndex = this.packs.findIndex(p => p.packId === packId);
        if (existingIndex >= 0) {
          this.packs[existingIndex] = pack;
        } else {
          this.packs.push(pack);
        }
        
        return pack;
      } catch (error: any) {
        this.error = error?.body?.error ?? error?.message ?? 'Не удалось загрузить пак';
        throw error;
      } finally {
        this.loading = false;
      }
    },
    
    // Visual configuration methods
    getRoundVisualConfig(packId: string, roundIndex: number): VisualConfig | null {
      const pack = this.packs.find(p => p.packId === packId);
      if (!pack || !pack.rounds || !pack.rounds[roundIndex]) {
        return null;
      }
      return pack.rounds[roundIndex].visualConfig || null;
    },
    
    updateRoundVisualConfig(packId: string, roundIndex: number, visualConfig: VisualConfig) {
      const pack = this.packs.find(p => p.packId === packId);
      if (!pack || !pack.rounds || !pack.rounds[roundIndex]) {
        return;
      }
      
      pack.rounds[roundIndex].visualConfig = {
        ...pack.rounds[roundIndex].visualConfig,
        ...visualConfig
      };
    },
    
    getDefaultVisualConfig(roundType: string): VisualConfig {
      const configs: Record<string, VisualConfig> = {
        'BLITZ': {
          theme: 'neon',
          animations: true,
          effects: {
            glow: true,
            particles: false,
            transitions: true
          },
          colors: {
            primary: '#00ffff',
            secondary: '#ff00ff',
            accent: '#ffff00'
          }
        },
        'FACT_MYTH': {
          theme: 'modern',
          animations: true,
          effects: {
            glow: false,
            particles: false,
            transitions: true
          },
          colors: {
            primary: '#10b981',
            secondary: '#ef4444',
            accent: '#3b82f6'
          }
        },
        'TIMELINE': {
          theme: 'classic',
          animations: true,
          effects: {
            glow: false,
            particles: false,
            transitions: true
          },
          colors: {
            primary: '#f59e0b',
            secondary: '#d97706',
            accent: '#b45309'
          }
        },
        'MELODY': {
          theme: 'modern',
          animations: true,
          effects: {
            glow: true,
            particles: true,
            transitions: true
          },
          colors: {
            primary: '#8b5cf6',
            secondary: '#3b82f6',
            accent: '#ec4899'
          }
        },
        'ODD_ONE_OUT': {
          theme: 'modern',
          animations: true,
          effects: {
            glow: true,
            particles: false,
            transitions: true
          },
          colors: {
            primary: '#667eea',
            secondary: '#764ba2',
            accent: '#f093fb'
          }
        }
      };
      
      return configs[roundType] || {
        theme: 'classic',
        animations: true,
        effects: {
          glow: false,
          particles: false,
          transitions: true
        }
      };
    }
  }
});




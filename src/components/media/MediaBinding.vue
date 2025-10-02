<template>
  <div class="media-binding">
    <header class="binding-header">
      <h3>{{ title }}</h3>
      <p class="binding-subtitle">{{ subtitle }}</p>
      <div class="header-actions">
        <button 
          type="button" 
          class="action-btn secondary"
          @click="openMediaManager"
        >
          <span class="btn-icon">🎬</span>
          Media Manager
        </button>
      </div>
    </header>

    <!-- Filters -->
    <div class="binding-filters">
      <div class="filter-group">
        <label class="filter-label">
          Тип вопроса:
          <select v-model="filters.questionType" class="filter-select">
            <option value="">Все типы</option>
            <option value="MELODY">MELODY (аудио)</option>
            <option value="SCENE">SCENE (видео/изображения)</option>
          </select>
        </label>
      </div>
      
      <div class="filter-group">
        <label class="filter-label">
          Пак:
          <select v-model="filters.packId" class="filter-select">
            <option value="">Все паки</option>
            <option v-for="pack in availablePacks" :key="pack.id" :value="pack.id">
              {{ pack.name || pack.id }}
            </option>
          </select>
        </label>
      </div>
      
      <div class="filter-group">
        <label class="filter-label">
          Статус:
          <select v-model="filters.status" class="filter-select">
            <option value="">Все</option>
            <option value="placeholder">Требуют привязки</option>
            <option value="bound">Привязаны</option>
          </select>
        </label>
      </div>
      
      <button type="button" class="filter-btn" @click="loadQuestions">
        Обновить
      </button>
    </div>

    <!-- Questions list -->
    <div class="questions-section">
      <div v-if="loading" class="loading-state">
        <div class="spinner"></div>
        <span>Загрузка вопросов...</span>
      </div>
      
      <div v-else-if="error" class="error-state">
        <div class="error-icon">⚠️</div>
        <p>{{ error }}</p>
        <button type="button" class="retry-btn" @click="loadQuestions">
          Повторить
        </button>
      </div>
      
      <div v-else-if="!questions.length" class="empty-state">
        <div class="empty-icon">📝</div>
        <p>Нет вопросов по заданным фильтрам</p>
      </div>
      
      <div v-else class="questions-list">
        <div 
          v-for="question in questions" 
          :key="question.id"
          class="question-card"
          :class="{ 'question-card--bound': question.isBound }"
        >
          <div class="question-info">
            <div class="question-header">
              <span class="question-type">{{ question.type }}</span>
              <span class="question-id">{{ question.id }}</span>
              <span v-if="question.packId" class="question-pack">{{ question.packId }}</span>
            </div>
            
            <div class="question-content">
              <p class="question-prompt">
                {{ getQuestionPrompt(question) }}
              </p>
              
              <div class="question-meta">
                <span class="meta-item">{{ question.locale }}</span>
                <span v-if="question.category" class="meta-item">{{ question.category }}</span>
                <span v-if="question.difficulty" class="meta-item">
                  Сложность: {{ question.difficulty }}
                </span>
              </div>
            </div>
            
            <div class="current-media" v-if="question.currentMediaId">
              <span class="current-media-label">Текущее медиа:</span>
              <span class="current-media-id">{{ question.currentMediaId }}</span>
              <button 
                type="button" 
                class="preview-btn"
                @click="previewCurrentMedia(question)"
                :disabled="previewLoading"
              >
                👁️ Просмотр
              </button>
            </div>
          </div>
          
          <div class="binding-controls">
            <div class="media-selector">
              <label class="selector-label">
                Выберите медиа:
                <select 
                  :value="selectedMedia[question.id] || ''"
                  @change="onMediaSelect(question.id, $event)"
                  class="media-select"
                  :disabled="bindingLoading[question.id]"
                >
                  <option value="">-- Выберите медиа --</option>
                  <option 
                    v-for="media in getCompatibleMedia(question.type)"
                    :key="media.id"
                    :value="media.id"
                  >
                    {{ media.meta?.title || media.id }} 
                    ({{ media.type }}, {{ formatDuration(media.durationMs) }})
                  </option>
                </select>
              </label>
            </div>
            
            <div class="binding-actions">
              <button 
                type="button"
                class="bind-btn"
                @click="bindMedia(question)"
                :disabled="!selectedMedia[question.id] || bindingLoading[question.id]"
              >
                <span v-if="bindingLoading[question.id]" class="btn-spinner"></span>
                <span v-else>🔗</span>
                Привязать
              </button>
              
              <button 
                v-if="question.isBound"
                type="button"
                class="unbind-btn"
                @click="unbindMedia(question)"
                :disabled="bindingLoading[question.id]"
              >
                <span v-if="bindingLoading[question.id]" class="btn-spinner"></span>
                <span v-else>🔓</span>
                Отвязать
              </button>
              
              <button 
                type="button"
                class="preview-btn"
                @click="previewBinding(question)"
                :disabled="!selectedMedia[question.id] || previewLoading"
              >
                👁️ Предпросмотр
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Media Manager Modal -->
    <MediaManager
      v-if="showMediaManager"
      @close="showMediaManager = false"
    />

    <!-- Media preview modal -->
    <div v-if="showPreview" class="preview-modal" @click="closePreview">
      <div class="preview-content" @click.stop>
        <header class="preview-header">
          <h4>Предпросмотр медиа</h4>
          <button type="button" class="close-btn" @click="closePreview">×</button>
        </header>
        
        <div class="preview-player">
          <HLSPlayer
            v-if="previewMedia?.type === 'VIDEO'"
            :src="previewMedia.url"
            :show-controls="true"
            :show-info="true"
            :anti-seek="false"
          />
          <HLSAudioPlayer
            v-else-if="previewMedia?.type === 'AUDIO'"
            :src="previewMedia.url"
            :show-controls="true"
            :show-info="true"
            :show-waveform="true"
            :anti-seek="false"
          />
          <img
            v-else-if="previewMedia?.type === 'IMAGE'"
            :src="previewMedia.url"
            :alt="previewMedia.meta?.title || 'Preview'"
            class="preview-image"
          />
        </div>
        
        <div v-if="previewMedia" class="preview-info">
          <div class="info-row">
            <span class="info-label">ID:</span>
            <span class="info-value">{{ previewMedia.id }}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Тип:</span>
            <span class="info-value">{{ previewMedia.type }}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Название:</span>
            <span class="info-value">{{ previewMedia.meta?.title || 'Без названия' }}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Длительность:</span>
            <span class="info-value">{{ formatDuration(previewMedia.durationMs) }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import { fetchMediaAssets, type MediaAsset } from '@/api/admin';
import HLSPlayer from './HLSPlayer.vue';
import HLSAudioPlayer from './HLSAudioPlayer.vue';
import MediaManager from './MediaManager.vue';

interface Question {
  id: string;
  type: 'MELODY' | 'SCENE';
  locale: string;
  category?: string;
  difficulty?: number;
  payload: any;
  packId?: string;
  currentMediaId?: string;
  isBound: boolean;
}

interface Props {
  title?: string;
  subtitle?: string;
}

const props = withDefaults(defineProps<Props>(), {
  title: 'Привязка медиа к вопросам',
  subtitle: 'Выберите медиафайлы для вопросов типа MELODY и SCENE'
});

const questions = ref<Question[]>([]);
const mediaAssets = ref<MediaAsset[]>([]);
const availablePacks = ref<{ id: string; name?: string }[]>([]);
const loading = ref(false);
const error = ref('');
const bindingLoading = reactive<Record<string, boolean>>({});
const selectedMedia = reactive<Record<string, string>>({});
const previewLoading = ref(false);
const showPreview = ref(false);
const showMediaManager = ref(false);
const previewMedia = ref<MediaAsset | null>(null);

const filters = reactive({
  questionType: '',
  packId: '',
  status: ''
});

const getCompatibleMedia = computed(() => {
  return (questionType: string) => {
    if (questionType === 'MELODY') {
      return mediaAssets.value.filter(media => media.type === 'AUDIO');
    } else if (questionType === 'SCENE') {
      return mediaAssets.value.filter(media => ['VIDEO', 'IMAGE'].includes(media.type));
    }
    return [];
  };
});

onMounted(async () => {
  await Promise.all([
    loadMediaAssets(),
    loadQuestions(),
    loadAvailablePacks()
  ]);
});

async function loadMediaAssets() {
  try {
    mediaAssets.value = await fetchMediaAssets();
  } catch (err) {
    console.error('Failed to load media assets:', err);
  }
}

async function loadQuestions() {
  loading.value = true;
  error.value = '';
  
  try {
    // Build query parameters
    const params = new URLSearchParams();
    if (filters.questionType) params.set('type', filters.questionType);
    if (filters.packId) params.set('packId', filters.packId);
    
    const response = await fetch(`/api/admin/questions/media-binding?${params.toString()}`);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    const data = await response.json();
    questions.value = data.questions.map((q: any) => ({
      ...q,
      currentMediaId: getCurrentMediaId(q),
      isBound: isQuestionBound(q)
    }));
    
    // Filter by status if needed
    if (filters.status === 'placeholder') {
      questions.value = questions.value.filter(q => !q.isBound);
    } else if (filters.status === 'bound') {
      questions.value = questions.value.filter(q => q.isBound);
    }
    
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Ошибка загрузки вопросов';
  } finally {
    loading.value = false;
  }
}

async function loadAvailablePacks() {
  try {
    const response = await fetch('/api/admin/packs');
    if (response.ok) {
      const packs = await response.json();
      availablePacks.value = packs.map((pack: any) => ({
        id: pack.id,
        name: pack.titleRu || pack.titleEn || pack.name
      }));
    }
  } catch (err) {
    console.error('Failed to load packs:', err);
  }
}

function getCurrentMediaId(question: Question): string | undefined {
  if (question.type === 'MELODY') {
    return question.payload?.clipId;
  } else if (question.type === 'SCENE') {
    return question.payload?.stillId || question.payload?.clipId;
  }
  return undefined;
}

function isQuestionBound(question: Question): boolean {
  const mediaId = getCurrentMediaId(question);
  return !!(mediaId && !mediaId.startsWith('placeholder-'));
}

function getQuestionPrompt(question: Question): string {
  const prompt = question.payload?.prompt;
  if (typeof prompt === 'string') return prompt;
  if (typeof prompt === 'object') {
    return prompt?.ru || prompt?.en || 'Без описания';
  }
  return 'Без описания';
}

function onMediaSelect(questionId: string, event: Event) {
  const target = event.target as HTMLSelectElement;
  selectedMedia[questionId] = target.value;
}

async function bindMedia(question: Question) {
  const mediaId = selectedMedia[question.id];
  if (!mediaId) return;
  
  bindingLoading[question.id] = true;
  
  try {
    const response = await fetch(`/api/admin/questions/${question.id}/media`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mediaAssetId: mediaId,
        field: question.type === 'MELODY' ? 'clipId' : 'stillId'
      })
    });
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    // Update question
    question.currentMediaId = mediaId;
    question.isBound = true;
    
    // Clear selection
    delete selectedMedia[question.id];
    
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Ошибка привязки медиа';
  } finally {
    bindingLoading[question.id] = false;
  }
}

async function unbindMedia(question: Question) {
  bindingLoading[question.id] = true;
  
  try {
    const response = await fetch(`/api/admin/questions/${question.id}/media`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        field: question.type === 'MELODY' ? 'clipId' : 'stillId'
      })
    });
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    // Update question
    question.currentMediaId = undefined;
    question.isBound = false;
    
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Ошибка отвязки медиа';
  } finally {
    bindingLoading[question.id] = false;
  }
}

async function previewBinding(question: Question) {
  const mediaId = selectedMedia[question.id];
  if (!mediaId) return;
  
  const media = mediaAssets.value.find(m => m.id === mediaId);
  if (media) {
    previewMedia.value = media;
    showPreview.value = true;
  }
}

async function previewCurrentMedia(question: Question) {
  if (!question.currentMediaId) return;
  
  const media = mediaAssets.value.find(m => m.id === question.currentMediaId);
  if (media) {
    previewMedia.value = media;
    showPreview.value = true;
  }
}

function closePreview() {
  showPreview.value = false;
  previewMedia.value = null;
}

function openMediaManager() {
  showMediaManager.value = true;
}

function formatDuration(durationMs?: number): string {
  if (!durationMs) return '—';
  const seconds = Math.round(durationMs / 1000);
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
</script>

<style scoped>
.media-binding {
  display: grid;
  gap: 1.5rem;
}

.binding-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.binding-subtitle {
  color: #6b7280;
  margin: 0.5rem 0 0;
}

.header-actions {
  display: flex;
  gap: 1rem;
}

.action-btn {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 0.5rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.action-btn.secondary {
  background: #f1f5f9;
  color: #475569;
  border: 1px solid #e2e8f0;
}

.action-btn.secondary:hover {
  background: #e2e8f0;
}

.btn-icon {
  font-size: 1.2rem;
}

.binding-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  align-items: end;
  padding: 1rem;
  background: #f8fafc;
  border-radius: 0.5rem;
  border: 1px solid #e2e8f0;
}

.filter-group {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.filter-label {
  font-size: 0.875rem;
  font-weight: 600;
  color: #374151;
}

.filter-select {
  padding: 0.5rem;
  border: 1px solid #d1d5db;
  border-radius: 0.375rem;
  font-size: 0.875rem;
  min-width: 150px;
}

.filter-btn {
  background: #3b82f6;
  color: white;
  border: none;
  padding: 0.5rem 1rem;
  border-radius: 0.375rem;
  cursor: pointer;
  font-weight: 600;
  height: fit-content;
}

.filter-btn:hover {
  background: #2563eb;
}

.questions-section {
  min-height: 200px;
}

.loading-state,
.error-state,
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 3rem;
  text-align: center;
  color: #6b7280;
}

.spinner {
  width: 32px;
  height: 32px;
  border: 3px solid #e5e7eb;
  border-top: 3px solid #3b82f6;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-bottom: 1rem;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.error-icon,
.empty-icon {
  font-size: 3rem;
  margin-bottom: 1rem;
}

.retry-btn {
  background: #dc2626;
  color: white;
  border: none;
  padding: 0.5rem 1rem;
  border-radius: 0.375rem;
  cursor: pointer;
  font-weight: 600;
  margin-top: 1rem;
}

.retry-btn:hover {
  background: #b91c1c;
}

.questions-list {
  display: grid;
  gap: 1rem;
}

.question-card {
  background: white;
  border: 1px solid #e5e7eb;
  border-radius: 0.75rem;
  padding: 1.5rem;
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 1.5rem;
  align-items: start;
  transition: all 0.2s;
}

.question-card:hover {
  border-color: #3b82f6;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
}

.question-card--bound {
  border-color: #10b981;
  background: #f0fdf4;
}

.question-info {
  display: grid;
  gap: 0.75rem;
}

.question-header {
  display: flex;
  gap: 0.75rem;
  align-items: center;
  flex-wrap: wrap;
}

.question-type {
  background: #3b82f6;
  color: white;
  padding: 0.25rem 0.5rem;
  border-radius: 0.25rem;
  font-size: 0.75rem;
  font-weight: 600;
}

.question-id {
  font-family: monospace;
  font-size: 0.875rem;
  color: #6b7280;
}

.question-pack {
  background: #f3f4f6;
  color: #374151;
  padding: 0.25rem 0.5rem;
  border-radius: 0.25rem;
  font-size: 0.75rem;
}

.question-prompt {
  margin: 0;
  color: #374151;
  line-height: 1.5;
}

.question-meta {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.meta-item {
  background: #f9fafb;
  color: #6b7280;
  padding: 0.125rem 0.375rem;
  border-radius: 0.25rem;
  font-size: 0.75rem;
}

.current-media {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-radius: 0.375rem;
  font-size: 0.875rem;
}

.current-media-label {
  font-weight: 600;
  color: #065f46;
}

.current-media-id {
  font-family: monospace;
  color: #047857;
}

.binding-controls {
  display: grid;
  gap: 1rem;
  min-width: 300px;
}

.selector-label {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  font-size: 0.875rem;
  font-weight: 600;
  color: #374151;
}

.media-select {
  padding: 0.5rem;
  border: 1px solid #d1d5db;
  border-radius: 0.375rem;
  font-size: 0.875rem;
}

.binding-actions {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.bind-btn,
.unbind-btn,
.preview-btn {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.5rem 0.75rem;
  border: none;
  border-radius: 0.375rem;
  cursor: pointer;
  font-size: 0.875rem;
  font-weight: 600;
  transition: all 0.2s;
}

.bind-btn {
  background: #10b981;
  color: white;
}

.bind-btn:hover:not(:disabled) {
  background: #059669;
}

.unbind-btn {
  background: #f59e0b;
  color: white;
}

.unbind-btn:hover:not(:disabled) {
  background: #d97706;
}

.preview-btn {
  background: #6b7280;
  color: white;
}

.preview-btn:hover:not(:disabled) {
  background: #4b5563;
}

.bind-btn:disabled,
.unbind-btn:disabled,
.preview-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid transparent;
  border-top: 2px solid currentColor;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

.preview-modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.8);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 2rem;
}

.preview-content {
  background: white;
  border-radius: 0.75rem;
  max-width: 800px;
  max-height: 90vh;
  width: 100%;
  overflow: hidden;
  display: grid;
  grid-template-rows: auto 1fr auto;
}

.preview-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 1.5rem;
  border-bottom: 1px solid #e5e7eb;
}

.preview-header h4 {
  margin: 0;
  color: #374151;
}

.close-btn {
  background: none;
  border: none;
  font-size: 1.5rem;
  cursor: pointer;
  color: #6b7280;
  padding: 0.25rem;
  border-radius: 0.25rem;
}

.close-btn:hover {
  background: #f3f4f6;
  color: #374151;
}

.preview-player {
  padding: 1rem;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 300px;
}

.preview-image {
  max-width: 100%;
  max-height: 400px;
  object-fit: contain;
  border-radius: 0.5rem;
}

.preview-info {
  padding: 1rem 1.5rem;
  border-top: 1px solid #e5e7eb;
  background: #f8fafc;
  display: grid;
  gap: 0.5rem;
}

.info-row {
  display: flex;
  justify-content: space-between;
}

.info-label {
  font-weight: 600;
  color: #374151;
}

.info-value {
  color: #6b7280;
  font-family: monospace;
}
</style>


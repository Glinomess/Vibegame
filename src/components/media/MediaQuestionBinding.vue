<template>
  <div class="media-question-binding-modal" @click="closeModal">
    <div class="binding-content" @click.stop>
      <header class="binding-header">
        <h2 class="binding-title">
          <span class="title-icon">🔗</span>
          Привязка медиа к вопросам
        </h2>
        <button type="button" class="close-btn" @click="closeModal">×</button>
      </header>
      
      <div class="binding-body">
        <!-- Selected Assets -->
        <div class="selected-assets">
          <h3 class="section-title">Выбранные медиа-активы</h3>
          
          <div v-if="assets.length === 0" class="empty-state">
            <div class="empty-icon">📁</div>
            <p>Нет выбранных медиа-активов</p>
          </div>
          
          <div v-else class="assets-list">
            <div
              v-for="asset in assets"
              :key="asset.id"
              class="asset-item"
            >
              <div class="asset-preview">
                <div v-if="asset.type === 'VIDEO'" class="video-thumbnail">
                  <video
                    :src="asset.url"
                    class="thumbnail-media"
                    muted
                    preload="metadata"
                  />
                </div>
                
                <div v-else-if="asset.type === 'AUDIO'" class="audio-thumbnail">
                  <div class="audio-icon">🎵</div>
                </div>
                
                <div v-else-if="asset.type === 'IMAGE'" class="image-thumbnail">
                  <img
                    :src="asset.url"
                    :alt="asset.meta?.title || asset.id"
                    class="thumbnail-media"
                  />
                </div>
              </div>
              
              <div class="asset-info">
                <div class="asset-name">{{ asset.meta?.title || asset.id }}</div>
                <div class="asset-type">{{ asset.type }}</div>
              </div>
            </div>
          </div>
        </div>
        
        <!-- Question Selection -->
        <div class="question-selection">
          <h3 class="section-title">Выбор вопросов для привязки</h3>
          
          <!-- Filters -->
          <div class="filters">
            <div class="filter-group">
              <label class="filter-label">
                <span class="label-icon">🔍</span>
                Поиск:
                <input
                  v-model="searchQuery"
                  type="text"
                  placeholder="ID вопроса или текст..."
                  class="filter-input"
                />
              </label>
            </div>
            
            <div class="filter-group">
              <label class="filter-label">
                <span class="label-icon">📂</span>
                Тип вопроса:
                <select v-model="questionTypeFilter" class="filter-select">
                  <option value="">Все типы</option>
                  <option value="MELODY">MELODY (аудио)</option>
                  <option value="SCENE">SCENE (видео/изображения)</option>
                </select>
              </label>
            </div>
            
            <div class="filter-group">
              <label class="filter-label">
                <span class="label-icon">📦</span>
                Пак:
                <select v-model="packFilter" class="filter-select">
                  <option value="">Все паки</option>
                  <option
                    v-for="pack in availablePacks"
                    :key="pack.id"
                    :value="pack.id"
                  >
                    {{ pack.name || pack.id }}
                  </option>
                </select>
              </label>
            </div>
            
            <div class="filter-group">
              <label class="filter-label">
                <span class="label-icon">🏷️</span>
                Статус:
                <select v-model="statusFilter" class="filter-select">
                  <option value="">Все</option>
                  <option value="unbound">Без привязки</option>
                  <option value="bound">С привязкой</option>
                </select>
              </label>
            </div>
          </div>
          
          <!-- Questions List -->
          <div class="questions-container">
            <div v-if="loading" class="loading-state">
              <div class="spinner"></div>
              <p>Загрузка вопросов...</p>
            </div>
            
            <div v-else-if="error" class="error-state">
              <div class="error-icon">⚠️</div>
              <p class="error-message">{{ error }}</p>
              <button type="button" class="retry-btn" @click="loadQuestions">
                Повторить
              </button>
            </div>
            
            <div v-else-if="!filteredQuestions.length" class="empty-state">
              <div class="empty-icon">📝</div>
              <p>Нет вопросов по заданным фильтрам</p>
            </div>
            
            <div v-else class="questions-list">
              <div
                v-for="question in filteredQuestions"
                :key="question.id"
                class="question-item"
                :class="{ 'question-item--selected': selectedQuestions.includes(question.id) }"
                @click="toggleQuestionSelection(question.id)"
              >
                <div class="question-checkbox">
                  <input
                    type="checkbox"
                    :checked="selectedQuestions.includes(question.id)"
                    @change="toggleQuestionSelection(question.id)"
                  />
                </div>
                
                <div class="question-content">
                  <div class="question-header">
                    <span class="question-type">{{ question.type }}</span>
                    <span class="question-id">{{ question.id }}</span>
                    <span v-if="question.packId" class="question-pack">{{ question.packId }}</span>
                  </div>
                  
                  <div class="question-prompt">
                    {{ getQuestionPrompt(question) }}
                  </div>
                  
                  <div class="question-meta">
                    <span class="meta-item">{{ question.locale }}</span>
                    <span v-if="question.category" class="meta-item">{{ question.category }}</span>
                    <span v-if="question.difficulty" class="meta-item">
                      Сложность: {{ question.difficulty }}
                    </span>
                  </div>
                  
                  <div v-if="question.currentMediaId" class="current-binding">
                    <span class="binding-label">Текущая привязка:</span>
                    <span class="binding-id">{{ question.currentMediaId }}</span>
                  </div>
                </div>
                
                <div class="question-actions">
                  <button
                    type="button"
                    class="action-btn small"
                    @click.stop="previewQuestion(question)"
                    title="Предпросмотр вопроса"
                  >
                    👁️
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        <!-- Binding Configuration -->
        <div v-if="selectedQuestions.length > 0" class="binding-config">
          <h3 class="section-title">Настройка привязки</h3>
          
          <div class="config-grid">
            <div class="config-group">
              <label class="config-label">
                <span class="label-icon">🎯</span>
                Стратегия привязки:
                <select v-model="bindingStrategy" class="config-select">
                  <option value="one-to-one">Один к одному</option>
                  <option value="one-to-many">Один ко многим</option>
                  <option value="many-to-one">Многие к одному</option>
                </select>
              </label>
            </div>
            
            <div class="config-group">
              <label class="config-label">
                <span class="label-icon">🔄</span>
                <input
                  v-model="replaceExisting"
                  type="checkbox"
                  class="config-checkbox"
                />
                Заменить существующие привязки
              </label>
            </div>
            
            <div class="config-group">
              <label class="config-label">
                <span class="label-icon">⚡</span>
                <input
                  v-model="autoAssign"
                  type="checkbox"
                  class="config-checkbox"
                />
                Автоматическое назначение
              </label>
            </div>
          </div>
          
          <div class="binding-preview">
            <h4 class="preview-title">Предварительный просмотр привязки</h4>
            <div class="preview-list">
              <div
                v-for="(question, index) in selectedQuestions"
                :key="question"
                class="preview-item"
              >
                <div class="preview-question">
                  <span class="question-id">{{ question }}</span>
                  <span class="question-type">{{ getQuestionType(question) }}</span>
                </div>
                <div class="preview-arrow">→</div>
                <div class="preview-asset">
                  <span v-if="bindingStrategy === 'one-to-one'">
                    {{ getAssetForQuestion(index)?.meta?.title || getAssetForQuestion(index)?.id || 'Не назначено' }}
                  </span>
                  <span v-else-if="bindingStrategy === 'one-to-many'">
                    {{ assets[0]?.meta?.title || assets[0]?.id || 'Не назначено' }}
                  </span>
                  <span v-else-if="bindingStrategy === 'many-to-one'">
                    {{ assets[0]?.meta?.title || assets[0]?.id || 'Не назначено' }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      <footer class="binding-footer">
        <div class="footer-info">
          <span v-if="selectedQuestions.length > 0">
            Выбрано вопросов: {{ selectedQuestions.length }}
          </span>
          <span v-if="assets.length > 0">
            Медиа-активов: {{ assets.length }}
          </span>
        </div>
        
        <div class="footer-actions">
          <button
            type="button"
            class="action-btn secondary"
            @click="closeModal"
          >
            Отмена
          </button>
          
          <button
            type="button"
            class="action-btn primary"
            @click="executeBinding"
            :disabled="selectedQuestions.length === 0 || binding"
          >
            <span v-if="binding" class="btn-spinner"></span>
            <span v-else>Привязать {{ selectedQuestions.length }} вопросов</span>
          </button>
        </div>
      </footer>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { type MediaAsset } from '@/api/admin';

interface Question {
  id: string;
  type: 'MELODY' | 'SCENE';
  locale: string;
  category?: string;
  difficulty?: number;
  payload: any;
  packId?: string;
  currentMediaId?: string;
}

interface Pack {
  id: string;
  name?: string;
}

interface Props {
  assets: MediaAsset[];
}

interface Emits {
  (e: 'close'): void;
  (e: 'bound', bindings: Array<{ questionId: string; assetId: string }>): void;
}

const props = defineProps<Props>();
const emit = defineEmits<Emits>();

const loading = ref(false);
const error = ref('');
const questions = ref<Question[]>([]);
const availablePacks = ref<Pack[]>([]);
const selectedQuestions = ref<string[]>([]);
const binding = ref(false);

const searchQuery = ref('');
const questionTypeFilter = ref('');
const packFilter = ref('');
const statusFilter = ref('');

const bindingStrategy = ref<'one-to-one' | 'one-to-many' | 'many-to-one'>('one-to-one');
const replaceExisting = ref(false);
const autoAssign = ref(true);

const filteredQuestions = computed(() => {
  let filtered = [...questions.value];
  
  // Search filter
  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase();
    filtered = filtered.filter(q => 
      q.id.toLowerCase().includes(query) ||
      getQuestionPrompt(q).toLowerCase().includes(query)
    );
  }
  
  // Type filter
  if (questionTypeFilter.value) {
    filtered = filtered.filter(q => q.type === questionTypeFilter.value);
  }
  
  // Pack filter
  if (packFilter.value) {
    filtered = filtered.filter(q => q.packId === packFilter.value);
  }
  
  // Status filter
  if (statusFilter.value === 'unbound') {
    filtered = filtered.filter(q => !q.currentMediaId || q.currentMediaId.startsWith('placeholder-'));
  } else if (statusFilter.value === 'bound') {
    filtered = filtered.filter(q => q.currentMediaId && !q.currentMediaId.startsWith('placeholder-'));
  }
  
  return filtered;
});

onMounted(() => {
  loadQuestions();
  loadPacks();
});

async function loadQuestions() {
  loading.value = true;
  error.value = '';
  
  try {
    const response = await fetch('/api/admin/questions/media-binding');
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    const data = await response.json();
    questions.value = data.questions || [];
    
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Ошибка загрузки вопросов';
  } finally {
    loading.value = false;
  }
}

async function loadPacks() {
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

function toggleQuestionSelection(questionId: string) {
  const index = selectedQuestions.value.indexOf(questionId);
  if (index > -1) {
    selectedQuestions.value.splice(index, 1);
  } else {
    selectedQuestions.value.push(questionId);
  }
}

function getQuestionPrompt(question: Question): string {
  const prompt = question.payload?.prompt;
  if (typeof prompt === 'string') return prompt;
  if (typeof prompt === 'object') {
    return prompt?.ru || prompt?.en || 'Без описания';
  }
  return 'Без описания';
}

function getQuestionType(questionId: string): string {
  const question = questions.value.find(q => q.id === questionId);
  return question?.type || 'Unknown';
}

function getAssetForQuestion(questionIndex: number): MediaAsset | undefined {
  if (bindingStrategy.value === 'one-to-one') {
    return props.assets[questionIndex % props.assets.length];
  } else if (bindingStrategy.value === 'one-to-many') {
    return props.assets[0];
  } else if (bindingStrategy.value === 'many-to-one') {
    return props.assets[0];
  }
  return undefined;
}

function previewQuestion(question: Question) {
  // TODO: Implement question preview
  console.log('Preview question:', question);
}

async function executeBinding() {
  if (selectedQuestions.value.length === 0) return;
  
  binding.value = true;
  
  try {
    const bindings: Array<{ questionId: string; assetId: string }> = [];
    
    for (let i = 0; i < selectedQuestions.value.length; i++) {
      const questionId = selectedQuestions.value[i];
      const asset = getAssetForQuestion(i);
      
      if (asset) {
        bindings.push({
          questionId,
          assetId: asset.id
        });
      }
    }
    
    // TODO: Implement binding API
    console.log('Executing bindings:', bindings);
    
    emit('bound', bindings);
    closeModal();
    
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Ошибка привязки медиа';
  } finally {
    binding.value = false;
  }
}

function closeModal() {
  emit('close');
}
</script>

<style scoped>
.media-question-binding-modal {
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

.binding-content {
  background: white;
  border-radius: 1rem;
  max-width: 1200px;
  max-height: 90vh;
  width: 100%;
  overflow: hidden;
  display: grid;
  grid-template-rows: auto 1fr auto;
}

.binding-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.5rem 2rem;
  border-bottom: 1px solid #e2e8f0;
  background: #f8fafc;
}

.binding-title {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin: 0;
  font-size: 1.5rem;
  font-weight: 700;
  color: #1e293b;
}

.title-icon {
  font-size: 1.75rem;
}

.close-btn {
  background: none;
  border: none;
  font-size: 2rem;
  cursor: pointer;
  color: #64748b;
  padding: 0.25rem;
  border-radius: 0.25rem;
  transition: all 0.2s;
}

.close-btn:hover {
  background: #f1f5f9;
  color: #374151;
}

.binding-body {
  padding: 2rem;
  overflow-y: auto;
  display: grid;
  gap: 2rem;
}

.section-title {
  margin: 0 0 1rem 0;
  font-size: 1.25rem;
  font-weight: 600;
  color: #374151;
}

.selected-assets {
  display: grid;
  gap: 1rem;
}

.assets-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 1rem;
}

.asset-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 1rem;
  background: #f8fafc;
  border-radius: 0.75rem;
  border: 1px solid #e2e8f0;
}

.asset-preview {
  width: 60px;
  height: 60px;
  border-radius: 0.5rem;
  overflow: hidden;
  background: #e2e8f0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.video-thumbnail,
.image-thumbnail {
  width: 100%;
  height: 100%;
}

.thumbnail-media {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.audio-thumbnail {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
}

.audio-icon {
  font-size: 1.5rem;
  color: #3b82f6;
}

.asset-info {
  flex: 1;
  display: grid;
  gap: 0.25rem;
}

.asset-name {
  font-weight: 600;
  color: #374151;
  font-size: 0.875rem;
}

.asset-type {
  font-size: 0.75rem;
  color: #64748b;
  text-transform: uppercase;
}

.question-selection {
  display: grid;
  gap: 1.5rem;
}

.filters {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
  padding: 1.5rem;
  background: #f8fafc;
  border-radius: 0.75rem;
  border: 1px solid #e2e8f0;
}

.filter-group {
  display: grid;
  gap: 0.5rem;
}

.filter-label {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-weight: 600;
  color: #374151;
  font-size: 0.875rem;
}

.label-icon {
  font-size: 1rem;
}

.filter-input,
.filter-select {
  padding: 0.75rem;
  border: 1px solid #d1d5db;
  border-radius: 0.5rem;
  font-size: 0.875rem;
}

.filter-input:focus,
.filter-select:focus {
  outline: none;
  border-color: #3b82f6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}

.questions-container {
  max-height: 400px;
  overflow-y: auto;
  border: 1px solid #e2e8f0;
  border-radius: 0.75rem;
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
  color: #64748b;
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

.error-message {
  margin-bottom: 1rem;
  color: #dc2626;
  font-weight: 600;
}

.retry-btn {
  background: #dc2626;
  color: white;
  border: none;
  padding: 0.5rem 1rem;
  border-radius: 0.375rem;
  cursor: pointer;
  font-weight: 600;
}

.retry-btn:hover {
  background: #b91c1c;
}

.questions-list {
  display: grid;
  gap: 0.5rem;
  padding: 1rem;
}

.question-item {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1rem;
  background: white;
  border-radius: 0.5rem;
  border: 1px solid #e2e8f0;
  cursor: pointer;
  transition: all 0.2s;
}

.question-item:hover {
  border-color: #3b82f6;
  background: #f0f9ff;
}

.question-item--selected {
  border-color: #3b82f6;
  background: #dbeafe;
}

.question-checkbox {
  display: flex;
  align-items: center;
}

.question-content {
  flex: 1;
  display: grid;
  gap: 0.5rem;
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
  color: #374151;
  line-height: 1.5;
  font-size: 0.875rem;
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

.current-binding {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-radius: 0.375rem;
  font-size: 0.875rem;
}

.binding-label {
  font-weight: 600;
  color: #065f46;
}

.binding-id {
  font-family: monospace;
  color: #047857;
}

.question-actions {
  display: flex;
  gap: 0.5rem;
}

.action-btn {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem;
  border: none;
  border-radius: 0.375rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.action-btn.small {
  padding: 0.5rem;
  font-size: 0.875rem;
}

.action-btn.primary {
  background: #3b82f6;
  color: white;
}

.action-btn.primary:hover:not(:disabled) {
  background: #2563eb;
}

.action-btn.secondary {
  background: #f1f5f9;
  color: #475569;
  border: 1px solid #e2e8f0;
}

.action-btn.secondary:hover:not(:disabled) {
  background: #e2e8f0;
}

.action-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.binding-config {
  display: grid;
  gap: 1.5rem;
  padding: 1.5rem;
  background: #f0f9ff;
  border-radius: 0.75rem;
  border: 1px solid #bae6fd;
}

.config-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 1rem;
}

.config-group {
  display: grid;
  gap: 0.5rem;
}

.config-label {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-weight: 600;
  color: #1e40af;
  font-size: 0.875rem;
}

.config-select {
  padding: 0.75rem;
  border: 1px solid #bae6fd;
  border-radius: 0.5rem;
  font-size: 0.875rem;
  background: white;
}

.config-checkbox {
  width: 1.2rem;
  height: 1.2rem;
  accent-color: #3b82f6;
}

.binding-preview {
  display: grid;
  gap: 1rem;
}

.preview-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
  color: #1e40af;
}

.preview-list {
  display: grid;
  gap: 0.5rem;
}

.preview-item {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0.75rem;
  background: white;
  border-radius: 0.5rem;
  border: 1px solid #bae6fd;
}

.preview-question {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}

.preview-arrow {
  font-size: 1.2rem;
  color: #3b82f6;
}

.preview-asset {
  font-weight: 600;
  color: #374151;
}

.binding-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.5rem 2rem;
  border-top: 1px solid #e2e8f0;
  background: #f8fafc;
}

.footer-info {
  display: flex;
  gap: 1rem;
  font-size: 0.875rem;
  color: #64748b;
}

.footer-actions {
  display: flex;
  gap: 1rem;
}

.btn-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid transparent;
  border-top: 2px solid currentColor;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}
</style>

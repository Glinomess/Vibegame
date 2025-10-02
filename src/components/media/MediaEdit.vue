<template>
  <div class="media-edit-modal" @click="closeModal">
    <div class="edit-content" @click.stop>
      <header class="edit-header">
        <h2 class="edit-title">
          <span class="title-icon">✏️</span>
          Редактирование медиа-актива
        </h2>
        <button type="button" class="close-btn" @click="closeModal">×</button>
      </header>
      
      <div class="edit-body">
        <form @submit.prevent="saveAsset" class="edit-form">
          <!-- Basic Information -->
          <div class="form-section">
            <h3 class="section-title">Основная информация</h3>
            
            <div class="form-grid">
              <div class="form-group">
                <label class="form-label">
                  <span class="label-icon">🏷️</span>
                  Название:
                  <input
                    v-model="formData.title"
                    type="text"
                    class="form-input"
                    placeholder="Введите название медиа-файла"
                    required
                  />
                </label>
              </div>
              
              <div class="form-group">
                <label class="form-label">
                  <span class="label-icon">📝</span>
                  Описание:
                  <textarea
                    v-model="formData.description"
                    class="form-textarea"
                    placeholder="Описание медиа-файла..."
                    rows="3"
                  />
                </label>
              </div>
              
              <div class="form-group">
                <label class="form-label">
                  <span class="label-icon">🏷️</span>
                  Теги (через запятую):
                  <input
                    v-model="formData.tags"
                    type="text"
                    class="form-input"
                    placeholder="музыка, игра, фон"
                  />
                </label>
              </div>
              
              <div class="form-group">
                <label class="form-label">
                  <span class="label-icon">🔒</span>
                  <input
                    v-model="formData.isPrivate"
                    type="checkbox"
                    class="form-checkbox"
                  />
                  Приватный файл
                </label>
              </div>
            </div>
          </div>
          
          <!-- Technical Information -->
          <div class="form-section">
            <h3 class="section-title">Техническая информация</h3>
            
            <div class="form-grid">
              <div class="form-group">
                <label class="form-label">
                  <span class="label-icon">🆔</span>
                  ID:
                  <input
                    v-model="formData.id"
                    type="text"
                    class="form-input"
                    readonly
                  />
                </label>
              </div>
              
              <div class="form-group">
                <label class="form-label">
                  <span class="label-icon">📂</span>
                  Тип:
                  <select v-model="formData.type" class="form-select" disabled>
                    <option value="AUDIO">Аудио</option>
                    <option value="VIDEO">Видео</option>
                    <option value="IMAGE">Изображение</option>
                  </select>
                </label>
              </div>
              
              <div class="form-group">
                <label class="form-label">
                  <span class="label-icon">📏</span>
                  Размер:
                  <input
                    :value="formatFileSize(formData.size || 0)"
                    type="text"
                    class="form-input"
                    readonly
                  />
                </label>
              </div>
              
              <div class="form-group">
                <label class="form-label">
                  <span class="label-icon">⏱️</span>
                  Длительность:
                  <input
                    :value="formatDuration(formData.durationMs || 0)"
                    type="text"
                    class="form-input"
                    readonly
                  />
                </label>
              </div>
              
              <div class="form-group">
                <label class="form-label">
                  <span class="label-icon">📄</span>
                  Формат:
                  <input
                    v-model="formData.format"
                    type="text"
                    class="form-input"
                    readonly
                  />
                </label>
              </div>
              
              <div class="form-group">
                <label class="form-label">
                  <span class="label-icon">🔗</span>
                  URL:
                  <div class="url-group">
                    <input
                      v-model="formData.url"
                      type="text"
                      class="form-input"
                      readonly
                    />
                    <button
                      type="button"
                      class="action-btn small"
                      @click="copyUrl"
                      title="Копировать URL"
                    >
                      📋
                    </button>
                  </div>
                </label>
              </div>
            </div>
          </div>
          
          <!-- Media Preview -->
          <div class="form-section">
            <h3 class="section-title">Предпросмотр</h3>
            
            <div class="preview-container">
              <div v-if="formData.type === 'VIDEO'" class="video-preview">
                <video
                  :src="formData.url"
                  class="preview-media"
                  muted
                  preload="metadata"
                  controls
                />
              </div>
              
              <div v-else-if="formData.type === 'AUDIO'" class="audio-preview">
                <audio
                  :src="formData.url"
                  class="preview-media"
                  controls
                />
              </div>
              
              <div v-else-if="formData.type === 'IMAGE'" class="image-preview">
                <img
                  :src="formData.url"
                  :alt="formData.title"
                  class="preview-media"
                />
              </div>
            </div>
          </div>
          
          <!-- Advanced Settings -->
          <div class="form-section">
            <h3 class="section-title">Дополнительные настройки</h3>
            
            <div class="form-grid">
              <div class="form-group">
                <label class="form-label">
                  <span class="label-icon">🎯</span>
                  Категория:
                  <select v-model="formData.category" class="form-select">
                    <option value="">Выберите категорию</option>
                    <option value="music">Музыка</option>
                    <option value="sound">Звуки</option>
                    <option value="video">Видео</option>
                    <option value="image">Изображения</option>
                    <option value="other">Другое</option>
                  </select>
                </label>
              </div>
              
              <div class="form-group">
                <label class="form-label">
                  <span class="label-icon">⭐</span>
                  Рейтинг:
                  <select v-model="formData.rating" class="form-select">
                    <option value="0">Не оценено</option>
                    <option value="1">1 звезда</option>
                    <option value="2">2 звезды</option>
                    <option value="3">3 звезды</option>
                    <option value="4">4 звезды</option>
                    <option value="5">5 звезд</option>
                  </select>
                </label>
              </div>
              
              <div class="form-group">
                <label class="form-label">
                  <span class="label-icon">🏷️</span>
                  Статус:
                  <select v-model="formData.status" class="form-select">
                    <option value="active">Активный</option>
                    <option value="archived">Архивный</option>
                    <option value="processing">Обработка</option>
                    <option value="error">Ошибка</option>
                  </select>
                </label>
              </div>
              
              <div class="form-group">
                <label class="form-label">
                  <span class="label-icon">🔍</span>
                  Видимость в поиске:
                  <input
                    v-model="formData.searchable"
                    type="checkbox"
                    class="form-checkbox"
                  />
                  Доступен для поиска
                </label>
              </div>
            </div>
          </div>
          
          <!-- Custom Metadata -->
          <div class="form-section">
            <h3 class="section-title">Пользовательские метаданные</h3>
            
            <div class="metadata-editor">
              <div
                v-for="(value, key, index) in customMetadata"
                :key="index"
                class="metadata-item"
              >
                <input
                  v-model="metadataKeys[index]"
                  type="text"
                  class="metadata-key"
                  placeholder="Ключ"
                />
                <span class="metadata-separator">:</span>
                <input
                  v-model="metadataValues[index]"
                  type="text"
                  class="metadata-value"
                  placeholder="Значение"
                />
                <button
                  type="button"
                  class="action-btn small danger"
                  @click="removeMetadata(index)"
                  title="Удалить"
                >
                  🗑️
                </button>
              </div>
              
              <button
                type="button"
                class="action-btn secondary"
                @click="addMetadata"
              >
                <span class="btn-icon">➕</span>
                Добавить метаданные
              </button>
            </div>
          </div>
        </form>
      </div>
      
      <footer class="edit-footer">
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
            class="action-btn danger"
            @click="deleteAsset"
            :disabled="saving"
          >
            <span v-if="saving" class="btn-spinner"></span>
            <span v-else>Удалить</span>
          </button>
          
          <button
            type="button"
            class="action-btn primary"
            @click="saveAsset"
            :disabled="saving"
          >
            <span v-if="saving" class="btn-spinner"></span>
            <span v-else>Сохранить</span>
          </button>
        </div>
      </footer>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { type MediaAsset } from '@/api/admin';

interface Props {
  asset: MediaAsset | null;
}

interface Emits {
  (e: 'close'): void;
  (e: 'saved', asset: MediaAsset): void;
  (e: 'deleted', assetId: string): void;
}

const props = defineProps<Props>();
const emit = defineEmits<Emits>();

const saving = ref(false);
const formData = ref({
  id: '',
  title: '',
  description: '',
  tags: '',
  type: 'AUDIO' as 'AUDIO' | 'VIDEO' | 'IMAGE',
  url: '',
  size: 0,
  durationMs: 0,
  format: '',
  isPrivate: false,
  category: '',
  rating: 0,
  status: 'active',
  searchable: true
});

const customMetadata = ref<Record<string, string>>({});
const metadataKeys = ref<string[]>([]);
const metadataValues = ref<string[]>([]);

watch(() => props.asset, (newAsset) => {
  if (newAsset) {
    loadAssetData(newAsset);
  }
}, { immediate: true });

function loadAssetData(asset: MediaAsset) {
  formData.value = {
    id: asset.id,
    title: asset.meta?.title || '',
    description: asset.meta?.description || '',
    tags: Array.isArray(asset.meta?.tags) ? asset.meta.tags.join(', ') : '',
    type: asset.type,
    url: asset.url,
    size: asset.meta?.size || 0,
    durationMs: asset.durationMs || 0,
    format: asset.meta?.format || '',
    isPrivate: asset.meta?.isPrivate || false,
    category: asset.meta?.category || '',
    rating: asset.meta?.rating || 0,
    status: asset.meta?.status || 'active',
    searchable: asset.meta?.searchable !== false
  };
  
  // Load custom metadata
  const custom = { ...asset.meta };
  delete custom.title;
  delete custom.description;
  delete custom.tags;
  delete custom.size;
  delete custom.format;
  delete custom.isPrivate;
  delete custom.category;
  delete custom.rating;
  delete custom.status;
  delete custom.searchable;
  delete custom.createdAt;
  delete custom.updatedAt;
  
  customMetadata.value = custom;
  metadataKeys.value = Object.keys(custom);
  metadataValues.value = Object.values(custom);
}

function addMetadata() {
  metadataKeys.value.push('');
  metadataValues.value.push('');
}

function removeMetadata(index: number) {
  metadataKeys.value.splice(index, 1);
  metadataValues.value.splice(index, 1);
}

async function saveAsset() {
  if (!props.asset) return;
  
  saving.value = true;
  
  try {
    // Prepare metadata
    const metadata = {
      ...formData.value,
      tags: formData.value.tags ? formData.value.tags.split(',').map(t => t.trim()) : [],
      updatedAt: Date.now()
    };
    
    // Add custom metadata
    metadataKeys.value.forEach((key, index) => {
      if (key && metadataValues.value[index]) {
        metadata[key] = metadataValues.value[index];
      }
    });
    
    // TODO: Implement save API
    const updatedAsset: MediaAsset = {
      ...props.asset,
      meta: metadata
    };
    
    console.log('Saving asset:', updatedAsset);
    
    emit('saved', updatedAsset);
    closeModal();
    
  } catch (error) {
    console.error('Failed to save asset:', error);
  } finally {
    saving.value = false;
  }
}

async function deleteAsset() {
  if (!props.asset) return;
  
  if (!confirm(`Удалить медиа-актив "${props.asset.meta?.title || props.asset.id}"?`)) {
    return;
  }
  
  saving.value = true;
  
  try {
    // TODO: Implement delete API
    console.log('Deleting asset:', props.asset.id);
    
    emit('deleted', props.asset.id);
    closeModal();
    
  } catch (error) {
    console.error('Failed to delete asset:', error);
  } finally {
    saving.value = false;
  }
}

function closeModal() {
  emit('close');
}

function copyUrl() {
  navigator.clipboard.writeText(formData.value.url);
  // TODO: Show success notification
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function formatDuration(durationMs: number): string {
  if (!durationMs) return '—';
  
  const seconds = Math.round(durationMs / 1000);
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
</script>

<style scoped>
.media-edit-modal {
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

.edit-content {
  background: white;
  border-radius: 1rem;
  max-width: 1000px;
  max-height: 90vh;
  width: 100%;
  overflow: hidden;
  display: grid;
  grid-template-rows: auto 1fr auto;
}

.edit-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.5rem 2rem;
  border-bottom: 1px solid #e2e8f0;
  background: #f8fafc;
}

.edit-title {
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

.edit-body {
  padding: 2rem;
  overflow-y: auto;
}

.edit-form {
  display: grid;
  gap: 2rem;
}

.form-section {
  display: grid;
  gap: 1.5rem;
}

.section-title {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 600;
  color: #374151;
  padding-bottom: 0.75rem;
  border-bottom: 2px solid #e2e8f0;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 1.5rem;
}

.form-group {
  display: grid;
  gap: 0.5rem;
}

.form-label {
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

.form-input,
.form-textarea,
.form-select {
  padding: 0.75rem;
  border: 1px solid #d1d5db;
  border-radius: 0.5rem;
  font-size: 0.875rem;
  transition: border-color 0.2s;
}

.form-input:focus,
.form-textarea:focus,
.form-select:focus {
  outline: none;
  border-color: #3b82f6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}

.form-textarea {
  resize: vertical;
  min-height: 80px;
}

.form-checkbox {
  width: 1.2rem;
  height: 1.2rem;
  accent-color: #3b82f6;
}

.url-group {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}

.url-group .form-input {
  flex: 1;
}

.preview-container {
  background: #f8fafc;
  border-radius: 0.75rem;
  padding: 1.5rem;
  border: 1px solid #e2e8f0;
}

.video-preview,
.audio-preview,
.image-preview {
  display: flex;
  justify-content: center;
  align-items: center;
}

.preview-media {
  max-width: 100%;
  max-height: 300px;
  border-radius: 0.5rem;
}

.metadata-editor {
  display: grid;
  gap: 1rem;
}

.metadata-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem;
  background: #f8fafc;
  border-radius: 0.5rem;
  border: 1px solid #e2e8f0;
}

.metadata-key,
.metadata-value {
  flex: 1;
  padding: 0.5rem;
  border: 1px solid #d1d5db;
  border-radius: 0.375rem;
  font-size: 0.875rem;
}

.metadata-separator {
  font-weight: 600;
  color: #64748b;
}

.edit-footer {
  padding: 1.5rem 2rem;
  border-top: 1px solid #e2e8f0;
  background: #f8fafc;
}

.footer-actions {
  display: flex;
  gap: 1rem;
  justify-content: flex-end;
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

.action-btn.danger {
  background: #dc2626;
  color: white;
}

.action-btn.danger:hover:not(:disabled) {
  background: #b91c1c;
}

.action-btn.small {
  padding: 0.5rem;
  font-size: 0.875rem;
}

.action-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-icon {
  font-size: 1rem;
}

.btn-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid transparent;
  border-top: 2px solid currentColor;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
</style>

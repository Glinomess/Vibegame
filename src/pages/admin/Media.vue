<template>
  <section class="admin-media">
    <header class="admin-media__header">
      <div class="header-content">
        <h2>{{ strings.title }}</h2>
        <div class="header-tabs">
          <button 
            type="button" 
            class="tab-btn"
            :class="{ 'tab-btn--active': activeTab === 'upload' }"
            @click="activeTab = 'upload'"
          >
            📤 Загрузка
          </button>
          <button 
            type="button" 
            class="tab-btn"
            :class="{ 'tab-btn--active': activeTab === 'library' }"
            @click="activeTab = 'library'"
          >
            📚 Библиотека
          </button>
          <button 
            type="button" 
            class="tab-btn"
            :class="{ 'tab-btn--active': activeTab === 'binding' }"
            @click="activeTab = 'binding'"
          >
            🔗 Привязка
          </button>
        </div>
      </div>
    </header>

    <!-- Upload Tab -->
    <section v-if="activeTab === 'upload'" class="tab-content">
      <div class="upload-section">
        <h3>{{ strings.uploadTitle }}</h3>
        <p>{{ strings.uploadSubtitle }}</p>

        <div
          class="dropzone"
          :class="{ 'dropzone--dragover': isDragOver }"
          role="button"
          tabindex="0"
          @dragover.prevent="isDragOver = true"
          @dragleave.prevent="isDragOver = false"
          @drop.prevent="onDrop"
          @click="fileInput?.click()"
          @keydown.enter.prevent="fileInput?.click()"
          @keydown.space.prevent="fileInput?.click()"
        >
          <div class="dropzone-content">
            <div class="dropzone-icon">📁</div>
            <p class="dropzone-text">{{ strings.dropHere }}</p>
            <p class="dropzone-hint">или нажмите для выбора файлов</p>
            <div class="supported-formats">
              <span class="format-tag">MP4</span>
              <span class="format-tag">MP3</span>
              <span class="format-tag">WAV</span>
              <span class="format-tag">JPG</span>
              <span class="format-tag">PNG</span>
            </div>
          </div>
        </div>
        
        <input
          ref="fileInput"
          type="file"
          class="sr-only"
          accept="audio/*,video/*,image/*"
          multiple
          @change="onFileSelect"
        />

        <!-- Upload Progress -->
        <div v-if="uploadProgress.length" class="upload-progress">
          <h4>Загрузка файлов:</h4>
          <div class="progress-list">
            <div 
              v-for="progress in uploadProgress" 
              :key="progress.filename"
              class="progress-item"
            >
              <div class="progress-info">
                <span class="progress-filename">{{ progress.filename }}</span>
                <span class="progress-status">{{ progress.status }}</span>
              </div>
              <div class="progress-bar">
                <div 
                  class="progress-fill" 
                  :style="{ width: progress.percentage + '%' }"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Library Tab -->
    <section v-if="activeTab === 'library'" class="tab-content">
      <div class="library-section">
        <header class="library-header">
          <h3>{{ strings.recentUploads }}</h3>
          <div class="library-controls">
            <div class="filter-controls">
              <select v-model="libraryFilter" class="filter-select">
                <option value="">Все типы</option>
                <option value="AUDIO">🎵 Аудио</option>
                <option value="VIDEO">🎬 Видео</option>
                <option value="IMAGE">🖼️ Изображения</option>
              </select>
              <input 
                v-model="searchQuery"
                type="search"
                placeholder="Поиск по названию..."
                class="search-input"
              />
            </div>
            <button type="button" class="refresh-btn" @click="loadAssets" :disabled="loading">
              {{ actions.refresh }}
            </button>
          </div>
        </header>

        <div v-if="loading" class="loading-state">
          <div class="spinner"></div>
          <span>Загрузка медиафайлов...</span>
        </div>

        <div v-else-if="error" class="error-state">
          <div class="error-icon">⚠️</div>
          <p>{{ error }}</p>
          <button type="button" class="retry-btn" @click="loadAssets">
            Повторить
          </button>
        </div>

        <div v-else-if="!filteredAssets.length" class="empty-state">
          <div class="empty-icon">📁</div>
          <p>{{ strings.empty }}</p>
        </div>

        <div v-else class="assets-grid">
          <div 
            v-for="asset in filteredAssets" 
            :key="asset.id"
            class="asset-card"
            @click="previewAsset(asset)"
          >
            <div class="asset-preview">
              <div v-if="asset.type === 'IMAGE'" class="asset-image">
                <img :src="asset.url" :alt="asset.meta?.title || asset.id" />
              </div>
              <div v-else class="asset-placeholder">
                <span class="asset-icon">
                  {{ asset.type === 'AUDIO' ? '🎵' : '🎬' }}
                </span>
              </div>
            </div>
            
            <div class="asset-info">
              <h4 class="asset-title">{{ asset.meta?.title || asset.id }}</h4>
              <div class="asset-meta">
                <span class="asset-type">{{ asset.type }}</span>
                <span class="asset-duration">{{ renderDuration(asset.durationMs) }}</span>
              </div>
              <div class="asset-details">
                <span v-if="asset.meta?.resolution" class="detail-item">
                  {{ asset.meta.resolution }}
                </span>
                <span v-if="asset.meta?.codec" class="detail-item">
                  {{ asset.meta.codec }}
                </span>
                <span v-if="asset.meta?.license" class="detail-item">
                  {{ asset.meta.license }}
                </span>
              </div>
            </div>
            
            <div class="asset-actions">
              <button 
                type="button" 
                class="action-btn preview-btn"
                @click.stop="previewAsset(asset)"
              >
                👁️
              </button>
              <button 
                type="button" 
                class="action-btn copy-btn"
                @click.stop="copyAssetId(asset.id)"
              >
                📋
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Binding Tab -->
    <section v-if="activeTab === 'binding'" class="tab-content">
      <MediaBinding />
    </section>

    <!-- Asset Preview Modal -->
    <div v-if="showPreview" class="preview-modal" @click="closePreview">
      <div class="preview-content" @click.stop>
        <header class="preview-header">
          <h4>{{ previewAsset?.meta?.title || previewAsset?.id }}</h4>
          <button type="button" class="close-btn" @click="closePreview">×</button>
        </header>
        
        <div class="preview-player">
          <HLSPlayer
            v-if="previewAsset?.type === 'VIDEO'"
            :src="previewAsset.url"
            :show-controls="true"
            :show-info="true"
            :anti-seek="false"
          />
          <HLSAudioPlayer
            v-else-if="previewAsset?.type === 'AUDIO'"
            :src="previewAsset.url"
            :show-controls="true"
            :show-info="true"
            :show-waveform="true"
            :anti-seek="false"
          />
          <img
            v-else-if="previewAsset?.type === 'IMAGE'"
            :src="previewAsset.url"
            :alt="previewAsset.meta?.title || 'Preview'"
            class="preview-image"
          />
        </div>
        
        <div v-if="previewAsset" class="preview-details">
          <div class="details-grid">
            <div class="detail-row">
              <span class="detail-label">ID:</span>
              <span class="detail-value">{{ previewAsset.id }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">Тип:</span>
              <span class="detail-value">{{ previewAsset.type }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">Длительность:</span>
              <span class="detail-value">{{ renderDuration(previewAsset.durationMs) }}</span>
            </div>
            <div v-if="previewAsset.meta?.author" class="detail-row">
              <span class="detail-label">Автор:</span>
              <span class="detail-value">{{ previewAsset.meta.author }}</span>
            </div>
            <div v-if="previewAsset.meta?.license" class="detail-row">
              <span class="detail-label">Лицензия:</span>
              <span class="detail-value">{{ previewAsset.meta.license }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, reactive, watch } from 'vue';
import { useCurrentMessages } from '@/i18n/locale';
import { fetchMediaAssets, uploadMediaAsset, type MediaAsset } from '@/api/admin';
import MediaBinding from '@/components/media/MediaBinding.vue';
import HLSPlayer from '@/components/media/HLSPlayer.vue';
import HLSAudioPlayer from '@/components/media/HLSAudioPlayer.vue';

interface UploadProgress {
  filename: string;
  percentage: number;
  status: string;
}

const messages = useCurrentMessages();
const strings = computed(() => messages.value.admin.media);
const actions = computed(() => messages.value.actions);

const activeTab = ref('upload');
const fileInput = ref<HTMLInputElement | null>(null);
const assets = ref<MediaAsset[]>([]);
const loading = ref(false);
const error = ref('');
const isDragOver = ref(false);
const uploadProgress = ref<UploadProgress[]>([]);
const libraryFilter = ref('');
const searchQuery = ref('');
const showPreview = ref(false);
const previewAsset = ref<MediaAsset | null>(null);

const filteredAssets = computed(() => {
  let filtered = assets.value;
  
  if (libraryFilter.value) {
    filtered = filtered.filter(asset => asset.type === libraryFilter.value);
  }
  
  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase();
    filtered = filtered.filter(asset => 
      (asset.meta?.title?.toLowerCase().includes(query)) ||
      asset.id.toLowerCase().includes(query)
    );
  }
  
  return filtered;
});

async function onFileSelect(event: Event) {
  const target = event.target as HTMLInputElement;
  if (!target.files?.length) return;
  await handleUpload(target.files);
  target.value = '';
}

async function onDrop(event: DragEvent) {
  isDragOver.value = false;
  if (!event.dataTransfer?.files?.length) return;
  await handleUpload(event.dataTransfer.files);
}

async function handleUpload(list: FileList) {
  error.value = '';
  uploadProgress.value = [];
  
  const files = Array.from(list);
  
  for (const file of files) {
    const progress: UploadProgress = {
      filename: file.name,
      percentage: 0,
      status: 'Подготовка...'
    };
    uploadProgress.value.push(progress);
    
    const formData = new FormData();
    formData.append('file', file, file.name);
    formData.append('type', getMediaType(file));
    
    try {
      progress.status = 'Загрузка...';
      progress.percentage = 50;
      
      await uploadMediaAsset(formData);
      
      progress.status = 'Завершено';
      progress.percentage = 100;
    } catch (err) {
      progress.status = 'Ошибка';
      progress.percentage = 0;
      error.value = err instanceof Error ? err.message : 'Upload failed';
    }
  }
  
  // Clear progress after delay
  setTimeout(() => {
    uploadProgress.value = [];
  }, 3000);
  
  await loadAssets();
}

function getMediaType(file: File): string {
  if (file.type.startsWith('audio/')) return 'AUDIO';
  if (file.type.startsWith('video/')) return 'VIDEO';
  if (file.type.startsWith('image/')) return 'IMAGE';
  return 'AUDIO'; // Default fallback
}

async function loadAssets() {
  loading.value = true;
  error.value = '';
  try {
    assets.value = await fetchMediaAssets();
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Failed to load media';
  } finally {
    loading.value = false;
  }
}

function previewAsset(asset: MediaAsset) {
  previewAsset.value = asset;
  showPreview.value = true;
}

function closePreview() {
  showPreview.value = false;
  previewAsset.value = null;
}

async function copyAssetId(id: string) {
  try {
    await navigator.clipboard.writeText(id);
    // Could add a toast notification here
  } catch (err) {
    console.error('Failed to copy asset ID:', err);
  }
}

function renderDuration(durationMs?: number) {
  if (!durationMs) return '—';
  const seconds = Math.round(durationMs / 1000);
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return mins > 0 ? `${mins}:${secs.toString().padStart(2, '0')}` : `${secs}s`;
}

// Load assets on mount
loadAssets();
</script>

<style scoped>
.admin-media {
  display: grid;
  gap: 1.5rem;
}

.header-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.header-tabs {
  display: flex;
  gap: 0.5rem;
}

.tab-btn {
  padding: 0.5rem 1rem;
  border: 1px solid #d1d5db;
  background: white;
  border-radius: 0.375rem;
  cursor: pointer;
  font-weight: 500;
  transition: all 0.2s;
}

.tab-btn:hover {
  background: #f3f4f6;
}

.tab-btn--active {
  background: #3b82f6;
  color: white;
  border-color: #3b82f6;
}

.tab-content {
  background: white;
  border-radius: 0.75rem;
  padding: 1.5rem;
  border: 1px solid #e5e7eb;
}

/* Upload Tab Styles */
.upload-section {
  display: grid;
  gap: 1.5rem;
}

.dropzone {
  border: 2px dashed #d1d5db;
  border-radius: 0.75rem;
  padding: 3rem 2rem;
  text-align: center;
  cursor: pointer;
  transition: all 0.3s ease;
  background: #fafafa;
}

.dropzone:hover,
.dropzone--dragover {
  border-color: #3b82f6;
  background: #eff6ff;
}

.dropzone-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
}

.dropzone-icon {
  font-size: 3rem;
}

.dropzone-text {
  font-size: 1.125rem;
  font-weight: 600;
  color: #374151;
  margin: 0;
}

.dropzone-hint {
  color: #6b7280;
  margin: 0;
}

.supported-formats {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-top: 0.5rem;
}

.format-tag {
  background: #e5e7eb;
  color: #374151;
  padding: 0.25rem 0.5rem;
  border-radius: 0.25rem;
  font-size: 0.75rem;
  font-weight: 600;
}

.upload-progress {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 0.5rem;
  padding: 1rem;
}

.upload-progress h4 {
  margin: 0 0 1rem 0;
  color: #374151;
}

.progress-list {
  display: grid;
  gap: 0.75rem;
}

.progress-item {
  display: grid;
  gap: 0.5rem;
}

.progress-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.progress-filename {
  font-weight: 500;
  color: #374151;
}

.progress-status {
  font-size: 0.875rem;
  color: #6b7280;
}

.progress-bar {
  height: 6px;
  background: #e5e7eb;
  border-radius: 3px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: #3b82f6;
  border-radius: 3px;
  transition: width 0.3s ease;
}

/* Library Tab Styles */
.library-section {
  display: grid;
  gap: 1.5rem;
}

.library-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 1rem;
}

.library-controls {
  display: flex;
  gap: 1rem;
  align-items: center;
}

.filter-controls {
  display: flex;
  gap: 0.5rem;
}

.filter-select,
.search-input {
  padding: 0.5rem;
  border: 1px solid #d1d5db;
  border-radius: 0.375rem;
  font-size: 0.875rem;
}

.search-input {
  min-width: 200px;
}

.refresh-btn {
  background: #3b82f6;
  color: white;
  border: none;
  padding: 0.5rem 1rem;
  border-radius: 0.375rem;
  cursor: pointer;
  font-weight: 600;
  transition: background-color 0.2s;
}

.refresh-btn:hover:not(:disabled) {
  background: #2563eb;
}

.refresh-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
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

.assets-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 1rem;
}

.asset-card {
  background: white;
  border: 1px solid #e5e7eb;
  border-radius: 0.75rem;
  overflow: hidden;
  cursor: pointer;
  transition: all 0.2s;
  position: relative;
}

.asset-card:hover {
  border-color: #3b82f6;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
  transform: translateY(-2px);
}

.asset-preview {
  height: 160px;
  background: #f3f4f6;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.asset-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.asset-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
}

.asset-icon {
  font-size: 3rem;
  opacity: 0.5;
}

.asset-info {
  padding: 1rem;
}

.asset-title {
  margin: 0 0 0.5rem 0;
  font-size: 1rem;
  font-weight: 600;
  color: #374151;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.asset-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.5rem;
}

.asset-type {
  background: #3b82f6;
  color: white;
  padding: 0.125rem 0.375rem;
  border-radius: 0.25rem;
  font-size: 0.75rem;
  font-weight: 600;
}

.asset-duration {
  font-family: monospace;
  font-size: 0.875rem;
  color: #6b7280;
}

.asset-details {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.detail-item {
  background: #f3f4f6;
  color: #6b7280;
  padding: 0.125rem 0.375rem;
  border-radius: 0.25rem;
  font-size: 0.75rem;
}

.asset-actions {
  position: absolute;
  top: 0.5rem;
  right: 0.5rem;
  display: flex;
  gap: 0.25rem;
  opacity: 0;
  transition: opacity 0.2s;
}

.asset-card:hover .asset-actions {
  opacity: 1;
}

.action-btn {
  background: rgba(0, 0, 0, 0.7);
  color: white;
  border: none;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.875rem;
  transition: all 0.2s;
}

.action-btn:hover {
  background: rgba(0, 0, 0, 0.9);
  transform: scale(1.1);
}

/* Preview Modal Styles */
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
  max-width: 900px;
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
  font-size: 1.125rem;
}

.close-btn {
  background: none;
  border: none;
  font-size: 1.5rem;
  cursor: pointer;
  color: #6b7280;
  padding: 0.25rem;
  border-radius: 0.25rem;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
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
  background: #f8fafc;
}

.preview-image {
  max-width: 100%;
  max-height: 500px;
  object-fit: contain;
  border-radius: 0.5rem;
}

.preview-details {
  padding: 1rem 1.5rem;
  border-top: 1px solid #e5e7eb;
  background: #f8fafc;
}

.details-grid {
  display: grid;
  gap: 0.5rem;
}

.detail-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.detail-label {
  font-weight: 600;
  color: #374151;
}

.detail-value {
  color: #6b7280;
  font-family: monospace;
  font-size: 0.875rem;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.dropzone {
  margin-top: 0.75rem;
  border: 2px dashed rgba(59, 130, 246, 0.5);
  border-radius: 1rem;
  padding: 2rem;
  text-align: center;
  cursor: pointer;
}

.assets__table {
  width: 100%;
  border-collapse: collapse;
  background: #fff;
  border-radius: 1rem;
  overflow: hidden;
}

.assets__table th,
.assets__table td {
  padding: 0.75rem 1rem;
  border-bottom: 1px solid rgba(15, 23, 42, 0.05);
  text-align: left;
}

.assets__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.refresh {
  padding: 0.45rem 1.25rem;
  border-radius: 999px;
  border: none;
  background: #38bdf8;
  color: #0f172a;
  font-weight: 600;
  cursor: pointer;
}

.placeholder,
.loading,
.error {
  color: #475569;
}

.error {
  color: #b91c1c;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  border: 0;
}
</style>


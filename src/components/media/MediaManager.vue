<template>
  <div class="media-manager">
    <!-- Header -->
    <header class="manager-header">
      <div class="header-content">
        <h1 class="manager-title">
          <span class="title-icon">🎬</span>
          Media Manager
        </h1>
        <p class="manager-subtitle">Управление медиа-активами, привязка к вопросам и предпросмотр</p>
      </div>
      
      <div class="header-actions">
        <button 
          type="button" 
          class="action-btn primary"
          @click="showUploadModal = true"
        >
          <span class="btn-icon">📁</span>
          Загрузить медиа
        </button>
        
        <button 
          type="button" 
          class="action-btn secondary"
          @click="refreshAssets"
          :disabled="loading"
        >
          <span class="btn-icon" :class="{ 'spinning': loading }">🔄</span>
          Обновить
        </button>
      </div>
    </header>

    <!-- Filters and Search -->
    <div class="manager-filters">
      <div class="filter-group">
        <label class="filter-label">
          <span class="label-icon">🔍</span>
          Поиск:
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Название, ID или теги..."
            class="filter-input"
          />
        </label>
      </div>
      
      <div class="filter-group">
        <label class="filter-label">
          <span class="label-icon">📂</span>
          Тип:
          <select v-model="typeFilter" class="filter-select">
            <option value="">Все типы</option>
            <option value="AUDIO">Аудио</option>
            <option value="VIDEO">Видео</option>
            <option value="IMAGE">Изображения</option>
          </select>
        </label>
      </div>
      
      <div class="filter-group">
        <label class="filter-label">
          <span class="label-icon">🏷️</span>
          Статус:
          <select v-model="statusFilter" class="filter-select">
            <option value="">Все</option>
            <option value="active">Активные</option>
            <option value="archived">Архивные</option>
            <option value="processing">Обработка</option>
          </select>
        </label>
      </div>
      
      <div class="filter-group">
        <label class="filter-label">
          <span class="label-icon">📊</span>
          Сортировка:
          <select v-model="sortBy" class="filter-select">
            <option value="created">По дате создания</option>
            <option value="name">По названию</option>
            <option value="size">По размеру</option>
            <option value="duration">По длительности</option>
          </select>
        </label>
      </div>
    </div>

    <!-- Media Grid -->
    <div class="media-grid">
      <div v-if="loading" class="loading-state">
        <div class="spinner"></div>
        <p>Загрузка медиа-активов...</p>
      </div>
      
      <div v-else-if="error" class="error-state">
        <div class="error-icon">⚠️</div>
        <p class="error-message">{{ error }}</p>
        <button type="button" class="retry-btn" @click="refreshAssets">
          Повторить
        </button>
      </div>
      
      <div v-else-if="!filteredAssets.length" class="empty-state">
        <div class="empty-icon">📁</div>
        <p>Нет медиа-активов по заданным фильтрам</p>
        <button type="button" class="action-btn primary" @click="showUploadModal = true">
          Загрузить первое медиа
        </button>
      </div>
      
      <div v-else class="assets-grid">
        <div
          v-for="asset in filteredAssets"
          :key="asset.id"
          class="asset-card"
          :class="{ 'asset-card--selected': selectedAssets.includes(asset.id) }"
          @click="toggleAssetSelection(asset.id)"
        >
          <!-- Asset Preview -->
          <div class="asset-preview">
            <div v-if="asset.type === 'VIDEO'" class="video-preview">
              <video
                :src="asset.url"
                :poster="asset.meta?.thumbnail"
                class="preview-video"
                muted
                preload="metadata"
                @loadedmetadata="onVideoLoaded"
              />
              <div class="play-overlay">
                <button 
                  type="button" 
                  class="play-btn"
                  @click.stop="previewAsset(asset)"
                >
                  ▶️
                </button>
              </div>
            </div>
            
            <div v-else-if="asset.type === 'AUDIO'" class="audio-preview">
              <div class="audio-icon">🎵</div>
              <div class="audio-waveform">
                <div 
                  v-for="i in 20" 
                  :key="i"
                  class="wave-bar"
                  :style="{ height: Math.random() * 100 + '%' }"
                />
              </div>
            </div>
            
            <div v-else-if="asset.type === 'IMAGE'" class="image-preview">
              <img
                :src="asset.url"
                :alt="asset.meta?.title || asset.id"
                class="preview-image"
                @load="onImageLoaded"
              />
            </div>
            
            <!-- Asset Type Badge -->
            <div class="asset-type-badge" :class="`badge--${asset.type.toLowerCase()}`">
              {{ asset.type }}
            </div>
            
            <!-- Duration Badge -->
            <div v-if="asset.durationMs" class="duration-badge">
              {{ formatDuration(asset.durationMs) }}
            </div>
          </div>
          
          <!-- Asset Info -->
          <div class="asset-info">
            <h3 class="asset-title">
              {{ asset.meta?.title || asset.id }}
            </h3>
            
            <div class="asset-meta">
              <span class="meta-item">
                <span class="meta-icon">🆔</span>
                {{ asset.id }}
              </span>
              
              <span v-if="asset.meta?.size" class="meta-item">
                <span class="meta-icon">📏</span>
                {{ formatFileSize(asset.meta.size) }}
              </span>
              
              <span v-if="asset.meta?.format" class="meta-item">
                <span class="meta-icon">📄</span>
                {{ asset.meta.format }}
              </span>
            </div>
            
            <div v-if="asset.meta?.tags" class="asset-tags">
              <span
                v-for="tag in asset.meta.tags"
                :key="tag"
                class="tag"
              >
                {{ tag }}
              </span>
            </div>
          </div>
          
          <!-- Asset Actions -->
          <div class="asset-actions">
            <button
              type="button"
              class="action-btn small"
              @click.stop="previewAsset(asset)"
              title="Предпросмотр"
            >
              👁️
            </button>
            
            <button
              type="button"
              class="action-btn small"
              @click.stop="editAsset(asset)"
              title="Редактировать"
            >
              ✏️
            </button>
            
            <button
              type="button"
              class="action-btn small danger"
              @click.stop="deleteAsset(asset)"
              title="Удалить"
            >
              🗑️
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Bulk Actions -->
    <div v-if="selectedAssets.length > 0" class="bulk-actions">
      <div class="bulk-info">
        Выбрано: {{ selectedAssets.length }} активов
      </div>
      
      <div class="bulk-buttons">
        <button
          type="button"
          class="action-btn secondary"
          @click="clearSelection"
        >
          Снять выделение
        </button>
        
        <button
          type="button"
          class="action-btn danger"
          @click="bulkDelete"
        >
          Удалить выбранные
        </button>
        
        <button
          type="button"
          class="action-btn primary"
          @click="bulkBindToQuestions"
        >
          Привязать к вопросам
        </button>
      </div>
    </div>

    <!-- Upload Modal -->
    <MediaUpload
      v-if="showUploadModal"
      @close="showUploadModal = false"
      @uploaded="onAssetUploaded"
    />

    <!-- Preview Modal -->
    <MediaPreview
      v-if="showPreviewModal"
      :asset="previewAsset"
      @close="showPreviewModal = false"
    />

    <!-- Edit Modal -->
    <MediaEdit
      v-if="showEditModal"
      :asset="editAsset"
      @close="showEditModal = false"
      @saved="onAssetUpdated"
    />

    <!-- Question Binding Modal -->
    <MediaQuestionBinding
      v-if="showBindingModal"
      :assets="selectedAssetsForBinding"
      @close="showBindingModal = false"
      @bound="onAssetsBound"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { fetchMediaAssets, type MediaAsset } from '@/api/admin';
import MediaUpload from './MediaUpload.vue';
import MediaPreview from './MediaPreview.vue';
import MediaEdit from './MediaEdit.vue';
import MediaQuestionBinding from './MediaQuestionBinding.vue';

interface AssetFilters {
  search: string;
  type: string;
  status: string;
  sortBy: string;
}

const loading = ref(false);
const error = ref('');
const assets = ref<MediaAsset[]>([]);
const selectedAssets = ref<string[]>([]);
const showUploadModal = ref(false);
const showPreviewModal = ref(false);
const showEditModal = ref(false);
const showBindingModal = ref(false);
const previewAsset = ref<MediaAsset | null>(null);
const editAsset = ref<MediaAsset | null>(null);
const selectedAssetsForBinding = ref<MediaAsset[]>([]);

const filters = ref<AssetFilters>({
  search: '',
  type: '',
  status: '',
  sortBy: 'created'
});

const filteredAssets = computed(() => {
  let filtered = [...assets.value];
  
  // Search filter
  if (filters.value.search) {
    const query = filters.value.search.toLowerCase();
    filtered = filtered.filter(asset => 
      asset.id.toLowerCase().includes(query) ||
      asset.meta?.title?.toLowerCase().includes(query) ||
      asset.meta?.tags?.some((tag: string) => tag.toLowerCase().includes(query))
    );
  }
  
  // Type filter
  if (filters.value.type) {
    filtered = filtered.filter(asset => asset.type === filters.value.type);
  }
  
  // Status filter
  if (filters.value.status) {
    filtered = filtered.filter(asset => {
      const status = asset.meta?.status || 'active';
      return status === filters.value.status;
    });
  }
  
  // Sort
  switch (filters.value.sortBy) {
    case 'name':
      filtered.sort((a, b) => (a.meta?.title || a.id).localeCompare(b.meta?.title || b.id));
      break;
    case 'size':
      filtered.sort((a, b) => (b.meta?.size || 0) - (a.meta?.size || 0));
      break;
    case 'duration':
      filtered.sort((a, b) => (b.durationMs || 0) - (a.durationMs || 0));
      break;
    case 'created':
    default:
      filtered.sort((a, b) => (b.meta?.createdAt || 0) - (a.meta?.createdAt || 0));
      break;
  }
  
  return filtered;
});

// Computed properties for filters
const searchQuery = computed({
  get: () => filters.value.search,
  set: (value: string) => { filters.value.search = value; }
});

const typeFilter = computed({
  get: () => filters.value.type,
  set: (value: string) => { filters.value.type = value; }
});

const statusFilter = computed({
  get: () => filters.value.status,
  set: (value: string) => { filters.value.status = value; }
});

const sortBy = computed({
  get: () => filters.value.sortBy,
  set: (value: string) => { filters.value.sortBy = value; }
});

onMounted(() => {
  loadAssets();
});

async function loadAssets() {
  loading.value = true;
  error.value = '';
  
  try {
    assets.value = await fetchMediaAssets();
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Ошибка загрузки медиа-активов';
  } finally {
    loading.value = false;
  }
}

async function refreshAssets() {
  await loadAssets();
}

function toggleAssetSelection(assetId: string) {
  const index = selectedAssets.value.indexOf(assetId);
  if (index > -1) {
    selectedAssets.value.splice(index, 1);
  } else {
    selectedAssets.value.push(assetId);
  }
}

function clearSelection() {
  selectedAssets.value = [];
}

function previewAsset(asset: MediaAsset) {
  previewAsset.value = asset;
  showPreviewModal.value = true;
}

function editAsset(asset: MediaAsset) {
  editAsset.value = asset;
  showEditModal.value = true;
}

async function deleteAsset(asset: MediaAsset) {
  if (!confirm(`Удалить медиа-актив "${asset.meta?.title || asset.id}"?`)) {
    return;
  }
  
  try {
    // TODO: Implement delete API
    console.log('Deleting asset:', asset.id);
    await loadAssets();
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Ошибка удаления медиа-актива';
  }
}

async function bulkDelete() {
  if (!confirm(`Удалить ${selectedAssets.value.length} выбранных активов?`)) {
    return;
  }
  
  try {
    // TODO: Implement bulk delete API
    console.log('Bulk deleting assets:', selectedAssets.value);
    await loadAssets();
    clearSelection();
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Ошибка массового удаления';
  }
}

function bulkBindToQuestions() {
  selectedAssetsForBinding.value = assets.value.filter(asset => 
    selectedAssets.value.includes(asset.id)
  );
  showBindingModal.value = true;
}

function onAssetUploaded(asset: MediaAsset) {
  assets.value.unshift(asset);
  showUploadModal.value = false;
}

function onAssetUpdated(updatedAsset: MediaAsset) {
  const index = assets.value.findIndex(asset => asset.id === updatedAsset.id);
  if (index > -1) {
    assets.value[index] = updatedAsset;
  }
  showEditModal.value = false;
}

function onAssetsBound() {
  showBindingModal.value = false;
  clearSelection();
}

function onVideoLoaded(event: Event) {
  const video = event.target as HTMLVideoElement;
  // Video loaded successfully
}

function onImageLoaded(event: Event) {
  const img = event.target as HTMLImageElement;
  // Image loaded successfully
}

function formatDuration(durationMs: number): string {
  const seconds = Math.round(durationMs / 1000);
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}
</script>

<style scoped>
.media-manager {
  display: grid;
  gap: 2rem;
  padding: 2rem;
  background: #f8fafc;
  min-height: 100vh;
}

.manager-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 2rem;
  background: white;
  border-radius: 1rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.header-content {
  display: grid;
  gap: 0.5rem;
}

.manager-title {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin: 0;
  font-size: 2rem;
  font-weight: 700;
  color: #1e293b;
}

.title-icon {
  font-size: 2.5rem;
}

.manager-subtitle {
  margin: 0;
  color: #64748b;
  font-size: 1.1rem;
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
  text-decoration: none;
}

.action-btn.primary {
  background: #3b82f6;
  color: white;
}

.action-btn.primary:hover {
  background: #2563eb;
  transform: translateY(-1px);
}

.action-btn.secondary {
  background: #f1f5f9;
  color: #475569;
  border: 1px solid #e2e8f0;
}

.action-btn.secondary:hover {
  background: #e2e8f0;
}

.action-btn.danger {
  background: #dc2626;
  color: white;
}

.action-btn.danger:hover {
  background: #b91c1c;
}

.action-btn.small {
  padding: 0.5rem;
  font-size: 0.875rem;
}

.action-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none;
}

.btn-icon {
  font-size: 1.2rem;
}

.btn-icon.spinning {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.manager-filters {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
  padding: 1.5rem;
  background: white;
  border-radius: 1rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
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
  transition: border-color 0.2s;
}

.filter-input:focus,
.filter-select:focus {
  outline: none;
  border-color: #3b82f6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}

.media-grid {
  min-height: 400px;
}

.loading-state,
.error-state,
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 4rem;
  text-align: center;
  background: white;
  border-radius: 1rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.spinner {
  width: 48px;
  height: 48px;
  border: 4px solid #e5e7eb;
  border-top: 4px solid #3b82f6;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-bottom: 1rem;
}

.error-icon,
.empty-icon {
  font-size: 4rem;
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
  padding: 0.75rem 1.5rem;
  border-radius: 0.5rem;
  cursor: pointer;
  font-weight: 600;
}

.retry-btn:hover {
  background: #b91c1c;
}

.assets-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 1.5rem;
}

.asset-card {
  background: white;
  border-radius: 1rem;
  overflow: hidden;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  transition: all 0.2s;
  cursor: pointer;
  border: 2px solid transparent;
}

.asset-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.asset-card--selected {
  border-color: #3b82f6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}

.asset-preview {
  position: relative;
  height: 200px;
  background: #f8fafc;
  overflow: hidden;
}

.video-preview,
.image-preview {
  width: 100%;
  height: 100%;
  position: relative;
}

.preview-video,
.preview-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.play-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.3);
  opacity: 0;
  transition: opacity 0.2s;
}

.asset-card:hover .play-overlay {
  opacity: 1;
}

.play-btn {
  background: rgba(255, 255, 255, 0.9);
  border: none;
  width: 60px;
  height: 60px;
  border-radius: 50%;
  font-size: 1.5rem;
  cursor: pointer;
  transition: all 0.2s;
}

.play-btn:hover {
  background: white;
  transform: scale(1.1);
}

.audio-preview {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  gap: 1rem;
  padding: 1rem;
}

.audio-icon {
  font-size: 3rem;
  color: #3b82f6;
}

.audio-waveform {
  display: flex;
  align-items: end;
  gap: 2px;
  height: 60px;
  flex: 1;
}

.wave-bar {
  flex: 1;
  background: #3b82f6;
  border-radius: 1px;
  min-height: 4px;
}

.asset-type-badge {
  position: absolute;
  top: 0.75rem;
  left: 0.75rem;
  padding: 0.25rem 0.5rem;
  border-radius: 0.25rem;
  font-size: 0.75rem;
  font-weight: 600;
  color: white;
}

.badge--audio {
  background: #10b981;
}

.badge--video {
  background: #3b82f6;
}

.badge--image {
  background: #f59e0b;
}

.duration-badge {
  position: absolute;
  bottom: 0.75rem;
  right: 0.75rem;
  padding: 0.25rem 0.5rem;
  background: rgba(0, 0, 0, 0.7);
  color: white;
  border-radius: 0.25rem;
  font-size: 0.75rem;
  font-weight: 600;
}

.asset-info {
  padding: 1rem;
}

.asset-title {
  margin: 0 0 0.75rem 0;
  font-size: 1.1rem;
  font-weight: 600;
  color: #1e293b;
  line-height: 1.4;
}

.asset-meta {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  margin-bottom: 0.75rem;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.875rem;
  color: #64748b;
}

.meta-icon {
  font-size: 0.75rem;
}

.asset-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
}

.tag {
  padding: 0.125rem 0.5rem;
  background: #f1f5f9;
  color: #475569;
  border-radius: 0.25rem;
  font-size: 0.75rem;
  font-weight: 500;
}

.asset-actions {
  display: flex;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  background: #f8fafc;
  border-top: 1px solid #e2e8f0;
}

.bulk-actions {
  position: fixed;
  bottom: 2rem;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1rem 2rem;
  background: white;
  border-radius: 1rem;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  z-index: 100;
}

.bulk-info {
  font-weight: 600;
  color: #374151;
}

.bulk-buttons {
  display: flex;
  gap: 0.75rem;
}
</style>

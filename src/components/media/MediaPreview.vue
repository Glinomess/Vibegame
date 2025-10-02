<template>
  <div class="media-preview-modal" @click="closeModal">
    <div class="preview-content" @click.stop>
      <header class="preview-header">
        <div class="header-info">
          <h2 class="preview-title">
            <span class="title-icon">👁️</span>
            Предпросмотр медиа
          </h2>
          <p class="preview-subtitle">{{ asset?.meta?.title || asset?.id || 'Медиа-файл' }}</p>
        </div>
        
        <div class="header-actions">
          <button
            type="button"
            class="action-btn secondary"
            @click="toggleFullscreen"
            :title="isFullscreen ? 'Выйти из полноэкранного режима' : 'Полноэкранный режим'"
          >
            <span v-if="isFullscreen">🔳</span>
            <span v-else>⛶</span>
          </button>
          
          <button
            type="button"
            class="action-btn secondary"
            @click="downloadAsset"
            title="Скачать файл"
          >
            📥
          </button>
          
          <button
            type="button"
            class="action-btn secondary"
            @click="copyAssetUrl"
            title="Копировать ссылку"
          >
            🔗
          </button>
          
          <button
            type="button"
            class="close-btn"
            @click="closeModal"
            title="Закрыть"
          >
            ×
          </button>
        </div>
      </header>
      
      <div class="preview-body">
        <!-- Media Player -->
        <div class="player-container" :class="{ 'player-container--fullscreen': isFullscreen }">
          <div v-if="asset?.type === 'VIDEO'" class="video-player">
            <HLSPlayer
              :src="asset.url"
              :show-controls="true"
              :show-info="true"
              :anti-seek="antiSeekMode"
              :max-duration="maxDuration"
              :allowed-seek-range="allowedSeekRange"
              @play="onPlay"
              @pause="onPause"
              @ended="onEnded"
              @error="onError"
              @timeupdate="onTimeUpdate"
              @seekattempt="onSeekAttempt"
            />
          </div>
          
          <div v-else-if="asset?.type === 'AUDIO'" class="audio-player">
            <HLSAudioPlayer
              :src="asset.url"
              :show-controls="true"
              :show-info="true"
              :show-waveform="true"
              :anti-seek="antiSeekMode"
              :max-duration="maxDuration"
              :allowed-seek-range="allowedSeekRange"
              @play="onPlay"
              @pause="onPause"
              @ended="onEnded"
              @error="onError"
              @timeupdate="onTimeUpdate"
              @seekattempt="onSeekAttempt"
            />
          </div>
          
          <div v-else-if="asset?.type === 'IMAGE'" class="image-player">
            <img
              :src="asset.url"
              :alt="asset.meta?.title || asset.id"
              class="preview-image"
              @load="onImageLoad"
              @error="onImageError"
            />
          </div>
          
          <div v-else class="unsupported-player">
            <div class="unsupported-icon">❌</div>
            <h3>Неподдерживаемый тип файла</h3>
            <p>Этот тип медиа-файла не может быть воспроизведен в предпросмотре</p>
          </div>
        </div>
        
        <!-- Player Controls -->
        <div class="player-controls">
          <div class="control-group">
            <label class="control-label">
              <input
                v-model="antiSeekMode"
                type="checkbox"
                class="control-checkbox"
              />
              <span class="control-text">Anti-seek режим</span>
            </label>
            
            <label class="control-label">
              <input
                v-model="showPlayerInfo"
                type="checkbox"
                class="control-checkbox"
              />
              <span class="control-text">Показать техническую информацию</span>
            </label>
          </div>
          
          <div v-if="antiSeekMode" class="anti-seek-settings">
            <div class="setting-group">
              <label class="setting-label">
                Максимальная длительность (сек):
                <input
                  v-model.number="maxDuration"
                  type="number"
                  min="0"
                  step="1"
                  class="setting-input"
                />
              </label>
            </div>
            
            <div class="setting-group">
              <label class="setting-label">
                Разрешенный диапазон перемотки (сек):
                <input
                  v-model.number="allowedSeekRange"
                  type="number"
                  min="0"
                  step="1"
                  class="setting-input"
                />
              </label>
            </div>
          </div>
        </div>
        
        <!-- Asset Information -->
        <div class="asset-info">
          <h3 class="info-title">Информация о файле</h3>
          
          <div class="info-grid">
            <div class="info-item">
              <span class="info-label">ID:</span>
              <span class="info-value">{{ asset?.id || '—' }}</span>
            </div>
            
            <div class="info-item">
              <span class="info-label">Тип:</span>
              <span class="info-value">{{ asset?.type || '—' }}</span>
            </div>
            
            <div class="info-item">
              <span class="info-label">Название:</span>
              <span class="info-value">{{ asset?.meta?.title || 'Без названия' }}</span>
            </div>
            
            <div class="info-item">
              <span class="info-label">Размер:</span>
              <span class="info-value">{{ formatFileSize(asset?.meta?.size || 0) }}</span>
            </div>
            
            <div class="info-item">
              <span class="info-label">Формат:</span>
              <span class="info-value">{{ asset?.meta?.format || '—' }}</span>
            </div>
            
            <div class="info-item">
              <span class="info-label">Длительность:</span>
              <span class="info-value">{{ formatDuration(asset?.durationMs || 0) }}</span>
            </div>
            
            <div class="info-item">
              <span class="info-label">Создан:</span>
              <span class="info-value">{{ formatDate(asset?.meta?.createdAt) }}</span>
            </div>
            
            <div class="info-item">
              <span class="info-label">Обновлен:</span>
              <span class="info-value">{{ formatDate(asset?.meta?.updatedAt) }}</span>
            </div>
          </div>
          
          <div v-if="asset?.meta?.tags" class="info-tags">
            <span class="tags-label">Теги:</span>
            <div class="tags-list">
              <span
                v-for="tag in asset.meta.tags"
                :key="tag"
                class="tag"
              >
                {{ tag }}
              </span>
            </div>
          </div>
          
          <div v-if="asset?.meta?.description" class="info-description">
            <span class="description-label">Описание:</span>
            <p class="description-text">{{ asset.meta.description }}</p>
          </div>
        </div>
        
        <!-- Player Statistics -->
        <div v-if="showPlayerInfo" class="player-stats">
          <h3 class="stats-title">Статистика воспроизведения</h3>
          
          <div class="stats-grid">
            <div class="stat-item">
              <span class="stat-label">Время воспроизведения:</span>
              <span class="stat-value">{{ formatTime(currentTime) }}</span>
            </div>
            
            <div class="stat-item">
              <span class="stat-label">Общая длительность:</span>
              <span class="stat-value">{{ formatTime(totalDuration) }}</span>
            </div>
            
            <div class="stat-item">
              <span class="stat-label">Прогресс:</span>
              <span class="stat-value">{{ progressPercentage }}%</span>
            </div>
            
            <div class="stat-item">
              <span class="stat-label">Попытки перемотки:</span>
              <span class="stat-value">{{ seekAttempts }}</span>
            </div>
            
            <div class="stat-item">
              <span class="stat-label">Статус:</span>
              <span class="stat-value" :class="`status--${playbackStatus}`">
                {{ getStatusText(playbackStatus) }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { type MediaAsset } from '@/api/admin';
import HLSPlayer from './HLSPlayer.vue';
import HLSAudioPlayer from './HLSAudioPlayer.vue';

interface Props {
  asset: MediaAsset | null;
}

interface Emits {
  (e: 'close'): void;
}

const props = defineProps<Props>();
const emit = defineEmits<Emits>();

const isFullscreen = ref(false);
const antiSeekMode = ref(false);
const showPlayerInfo = ref(false);
const maxDuration = ref(0);
const allowedSeekRange = ref(5);
const currentTime = ref(0);
const totalDuration = ref(0);
const seekAttempts = ref(0);
const playbackStatus = ref<'stopped' | 'playing' | 'paused' | 'error'>('stopped');

const progressPercentage = computed(() => {
  if (totalDuration.value === 0) return 0;
  return Math.round((currentTime.value / totalDuration.value) * 100);
});

watch(() => props.asset, (newAsset) => {
  if (newAsset) {
    resetPlayerState();
    if (newAsset.durationMs) {
      totalDuration.value = newAsset.durationMs / 1000;
    }
  }
});

onMounted(() => {
  document.addEventListener('keydown', handleKeydown);
  document.addEventListener('fullscreenchange', handleFullscreenChange);
});

onUnmounted(() => {
  document.removeEventListener('keydown', handleKeydown);
  document.removeEventListener('fullscreenchange', handleFullscreenChange);
});

function closeModal() {
  emit('close');
}

function resetPlayerState() {
  currentTime.value = 0;
  totalDuration.value = 0;
  seekAttempts.value = 0;
  playbackStatus.value = 'stopped';
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen();
  } else {
    document.exitFullscreen();
  }
}

function handleFullscreenChange() {
  isFullscreen.value = !!document.fullscreenElement;
}

function downloadAsset() {
  if (!props.asset?.url) return;
  
  const link = document.createElement('a');
  link.href = props.asset.url;
  link.download = props.asset.meta?.title || props.asset.id;
  link.click();
}

async function copyAssetUrl() {
  if (!props.asset?.url) return;
  
  try {
    await navigator.clipboard.writeText(props.asset.url);
    // TODO: Show success notification
    console.log('URL copied to clipboard');
  } catch (err) {
    console.error('Failed to copy URL:', err);
  }
}

function onPlay() {
  playbackStatus.value = 'playing';
}

function onPause() {
  playbackStatus.value = 'paused';
}

function onEnded() {
  playbackStatus.value = 'stopped';
}

function onError(error: string) {
  playbackStatus.value = 'error';
  console.error('Player error:', error);
}

function onTimeUpdate(time: number) {
  currentTime.value = time;
}

function onSeekAttempt(time: number) {
  seekAttempts.value++;
  console.warn(`Seek attempt blocked at ${time}s (attempt #${seekAttempts.value})`);
}

function onImageLoad() {
  console.log('Image loaded successfully');
}

function onImageError() {
  console.error('Failed to load image');
}

function getStatusText(status: string): string {
  const statusMap = {
    stopped: 'Остановлен',
    playing: 'Воспроизводится',
    paused: 'Приостановлен',
    error: 'Ошибка'
  };
  return statusMap[status as keyof typeof statusMap] || 'Неизвестно';
}

function formatTime(seconds: number): string {
  if (!isFinite(seconds)) return '00:00';
  
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function formatDuration(durationMs: number): string {
  if (!durationMs) return '—';
  return formatTime(durationMs / 1000);
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function formatDate(timestamp?: number): string {
  if (!timestamp) return '—';
  
  const date = new Date(timestamp);
  return date.toLocaleDateString('ru-RU', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && isFullscreen.value) {
    document.exitFullscreen();
  }
}
</script>

<style scoped>
.media-preview-modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.9);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 2rem;
}

.preview-content {
  background: white;
  border-radius: 1rem;
  max-width: 1200px;
  max-height: 90vh;
  width: 100%;
  overflow: hidden;
  display: grid;
  grid-template-rows: auto 1fr;
}

.preview-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.5rem 2rem;
  border-bottom: 1px solid #e2e8f0;
  background: #f8fafc;
}

.header-info {
  display: grid;
  gap: 0.25rem;
}

.preview-title {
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

.preview-subtitle {
  margin: 0;
  color: #64748b;
  font-size: 1rem;
}

.header-actions {
  display: flex;
  gap: 0.75rem;
  align-items: center;
}

.action-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border: none;
  border-radius: 0.5rem;
  background: #f1f5f9;
  color: #475569;
  cursor: pointer;
  transition: all 0.2s;
  font-size: 1.2rem;
}

.action-btn:hover {
  background: #e2e8f0;
  transform: translateY(-1px);
}

.close-btn {
  background: #dc2626;
  color: white;
  font-size: 1.5rem;
  font-weight: 700;
}

.close-btn:hover {
  background: #b91c1c;
}

.preview-body {
  padding: 2rem;
  overflow-y: auto;
  display: grid;
  gap: 2rem;
}

.player-container {
  position: relative;
  background: #000;
  border-radius: 0.75rem;
  overflow: hidden;
  min-height: 400px;
}

.player-container--fullscreen {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 1001;
  border-radius: 0;
  min-height: 100vh;
}

.video-player,
.audio-player {
  width: 100%;
  height: 100%;
}

.image-player {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  padding: 2rem;
}

.preview-image {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  border-radius: 0.5rem;
}

.unsupported-player {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  padding: 2rem;
  text-align: center;
  color: #64748b;
}

.unsupported-icon {
  font-size: 4rem;
  margin-bottom: 1rem;
}

.unsupported-player h3 {
  margin: 0 0 0.5rem 0;
  font-size: 1.5rem;
  font-weight: 600;
  color: #374151;
}

.unsupported-player p {
  margin: 0;
  font-size: 1rem;
}

.player-controls {
  padding: 1.5rem;
  background: #f8fafc;
  border-radius: 0.75rem;
  border: 1px solid #e2e8f0;
}

.control-group {
  display: flex;
  gap: 2rem;
  margin-bottom: 1rem;
}

.control-label {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  cursor: pointer;
  font-weight: 600;
  color: #374151;
}

.control-checkbox {
  width: 1.2rem;
  height: 1.2rem;
  accent-color: #3b82f6;
}

.control-text {
  font-size: 0.875rem;
}

.anti-seek-settings {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
  padding-top: 1rem;
  border-top: 1px solid #e2e8f0;
}

.setting-group {
  display: grid;
  gap: 0.5rem;
}

.setting-label {
  font-weight: 600;
  color: #374151;
  font-size: 0.875rem;
}

.setting-input {
  padding: 0.5rem;
  border: 1px solid #d1d5db;
  border-radius: 0.375rem;
  font-size: 0.875rem;
}

.setting-input:focus {
  outline: none;
  border-color: #3b82f6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}

.asset-info {
  display: grid;
  gap: 1.5rem;
}

.info-title {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 600;
  color: #374151;
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
}

.info-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.75rem;
  background: #f8fafc;
  border-radius: 0.5rem;
  border: 1px solid #e2e8f0;
}

.info-label {
  font-weight: 600;
  color: #374151;
  font-size: 0.875rem;
}

.info-value {
  color: #64748b;
  font-family: monospace;
  font-size: 0.875rem;
}

.info-tags {
  display: grid;
  gap: 0.5rem;
}

.tags-label {
  font-weight: 600;
  color: #374151;
  font-size: 0.875rem;
}

.tags-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.tag {
  padding: 0.25rem 0.75rem;
  background: #e2e8f0;
  color: #475569;
  border-radius: 0.375rem;
  font-size: 0.75rem;
  font-weight: 500;
}

.info-description {
  display: grid;
  gap: 0.5rem;
}

.description-label {
  font-weight: 600;
  color: #374151;
  font-size: 0.875rem;
}

.description-text {
  margin: 0;
  color: #64748b;
  line-height: 1.5;
  font-size: 0.875rem;
}

.player-stats {
  padding: 1.5rem;
  background: #f0f9ff;
  border-radius: 0.75rem;
  border: 1px solid #bae6fd;
}

.stats-title {
  margin: 0 0 1rem 0;
  font-size: 1.25rem;
  font-weight: 600;
  color: #1e40af;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
}

.stat-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.75rem;
  background: white;
  border-radius: 0.5rem;
  border: 1px solid #bae6fd;
}

.stat-label {
  font-weight: 600;
  color: #1e40af;
  font-size: 0.875rem;
}

.stat-value {
  color: #1e40af;
  font-family: monospace;
  font-size: 0.875rem;
  font-weight: 600;
}

.status--stopped {
  color: #64748b;
}

.status--playing {
  color: #10b981;
}

.status--paused {
  color: #f59e0b;
}

.status--error {
  color: #dc2626;
}
</style>

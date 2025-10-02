<template>
  <div class="hls-player" :class="{ 'hls-player--loading': loading }">
    <div class="player-container">
      <video
        ref="videoElement"
        class="player-video"
        :poster="poster"
        :muted="muted"
        :controls="showControls && !antiSeek"
        :playsinline="true"
        @loadstart="onLoadStart"
        @loadedmetadata="onLoadedMetadata"
        @canplay="onCanPlay"
        @play="onPlay"
        @pause="onPause"
        @ended="onEnded"
        @error="onError"
        @timeupdate="onTimeUpdate"
        @seeking="onSeeking"
        @seeked="onSeeked"
      />
      
      <!-- Custom controls for anti-seek mode -->
      <div v-if="antiSeek" class="custom-controls">
        <div class="controls-row">
          <button 
            type="button" 
            class="control-btn play-pause-btn"
            @click="togglePlayPause"
            :disabled="!canPlay"
          >
            <span v-if="isPlaying">⏸️</span>
            <span v-else>▶️</span>
          </button>
          
          <div class="time-display">
            <span class="current-time">{{ formatTime(currentTime) }}</span>
            <span class="separator">/</span>
            <span class="duration">{{ formatTime(duration) }}</span>
          </div>
          
          <div class="progress-container">
            <div class="progress-bar">
              <div 
                class="progress-fill" 
                :style="{ width: progressPercentage + '%' }"
              />
            </div>
          </div>
          
          <button 
            type="button" 
            class="control-btn volume-btn"
            @click="toggleMute"
          >
            <span v-if="muted || volume === 0">🔇</span>
            <span v-else-if="volume < 0.5">🔉</span>
            <span v-else>🔊</span>
          </button>
          
          <div class="volume-slider">
            <input
              type="range"
              min="0"
              max="1"
              step="0.1"
              :value="volume"
              @input="onVolumeChange"
              class="volume-input"
            />
          </div>
        </div>
      </div>
      
      <!-- Loading overlay -->
      <div v-if="loading" class="loading-overlay">
        <div class="spinner"></div>
        <p>{{ loadingText }}</p>
      </div>
      
      <!-- Error overlay -->
      <div v-if="error" class="error-overlay">
        <div class="error-icon">⚠️</div>
        <p class="error-message">{{ error }}</p>
        <button type="button" class="retry-btn" @click="retry">
          Повторить
        </button>
      </div>
    </div>
    
    <!-- Media info -->
    <div v-if="showInfo && mediaInfo" class="media-info">
      <div class="info-row">
        <span class="info-label">Формат:</span>
        <span class="info-value">{{ mediaInfo.format }}</span>
      </div>
      <div class="info-row">
        <span class="info-label">Разрешение:</span>
        <span class="info-value">{{ mediaInfo.resolution }}</span>
      </div>
      <div class="info-row">
        <span class="info-label">Битрейт:</span>
        <span class="info-value">{{ mediaInfo.bitrate }}</span>
      </div>
      <div class="info-row">
        <span class="info-label">Длительность:</span>
        <span class="info-value">{{ formatTime(duration) }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue';
import Hls from 'hls.js';

interface Props {
  src?: string;
  poster?: string;
  autoplay?: boolean;
  muted?: boolean;
  loop?: boolean;
  antiSeek?: boolean;
  showControls?: boolean;
  showInfo?: boolean;
  maxDuration?: number; // Максимальная длительность воспроизведения в секундах
  allowedSeekRange?: number; // Разрешенный диапазон перемотки в секундах
  loadingText?: string;
}

interface Emits {
  (e: 'play'): void;
  (e: 'pause'): void;
  (e: 'ended'): void;
  (e: 'timeupdate', time: number): void;
  (e: 'durationchange', duration: number): void;
  (e: 'error', error: string): void;
  (e: 'ready'): void;
  (e: 'seekattempt', time: number): void;
}

const props = withDefaults(defineProps<Props>(), {
  autoplay: false,
  muted: false,
  loop: false,
  antiSeek: false,
  showControls: true,
  showInfo: false,
  loadingText: 'Загрузка медиа...'
});

const emit = defineEmits<Emits>();

const videoElement = ref<HTMLVideoElement | null>(null);
const hls = ref<Hls | null>(null);
const loading = ref(false);
const error = ref('');
const canPlay = ref(false);
const isPlaying = ref(false);
const currentTime = ref(0);
const duration = ref(0);
const volume = ref(1);
const muted = ref(props.muted);
const lastValidTime = ref(0);
const seekAttempts = ref(0);
const maxSeekAttempts = 3;

const mediaInfo = ref<{
  format: string;
  resolution: string;
  bitrate: string;
} | null>(null);

const progressPercentage = computed(() => {
  if (duration.value === 0) return 0;
  return (currentTime.value / duration.value) * 100;
});

watch(() => props.src, (newSrc) => {
  if (newSrc) {
    loadMedia(newSrc);
  } else {
    cleanup();
  }
});

watch(() => props.muted, (newMuted) => {
  muted.value = newMuted;
  if (videoElement.value) {
    videoElement.value.muted = newMuted;
  }
});

onMounted(() => {
  if (props.src) {
    loadMedia(props.src);
  }
});

onUnmounted(() => {
  cleanup();
});

async function loadMedia(src: string) {
  cleanup();
  loading.value = true;
  error.value = '';
  canPlay.value = false;
  
  const video = videoElement.value;
  if (!video) return;
  
  try {
    if (src.endsWith('.m3u8')) {
      await loadHLS(src, video);
    } else {
      await loadDirect(src, video);
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Ошибка загрузки медиа';
    emit('error', error.value);
  } finally {
    loading.value = false;
  }
}

async function loadHLS(src: string, video: HTMLVideoElement) {
  if (!Hls.isSupported()) {
    throw new Error('HLS не поддерживается в этом браузере');
  }
  
  hls.value = new Hls({
    lowLatencyMode: true,
    backBufferLength: 90,
    maxBufferLength: 30,
    maxMaxBufferLength: 60,
    enableWorker: true,
    debug: false
  });
  
  hls.value.on(Hls.Events.MANIFEST_PARSED, (event, data) => {
    console.log('HLS manifest parsed:', data);
    mediaInfo.value = {
      format: 'HLS',
      resolution: data.levels?.[0]?.width ? `${data.levels[0].width}x${data.levels[0].height}` : 'Unknown',
      bitrate: data.levels?.[0]?.bitrate ? `${Math.round(data.levels[0].bitrate / 1000)}kbps` : 'Unknown'
    };
  });
  
  hls.value.on(Hls.Events.ERROR, (event, data) => {
    console.error('HLS error:', data);
    if (data.fatal) {
      switch (data.type) {
        case Hls.ErrorTypes.NETWORK_ERROR:
          error.value = 'Ошибка сети при загрузке HLS';
          break;
        case Hls.ErrorTypes.MEDIA_ERROR:
          error.value = 'Ошибка декодирования медиа';
          break;
        default:
          error.value = 'Критическая ошибка HLS';
          break;
      }
      emit('error', error.value);
    }
  });
  
  hls.value.loadSource(src);
  hls.value.attachMedia(video);
}

async function loadDirect(src: string, video: HTMLVideoElement) {
  video.src = src;
  
  // Определяем формат по расширению
  const extension = src.split('.').pop()?.toLowerCase();
  mediaInfo.value = {
    format: extension?.toUpperCase() || 'Unknown',
    resolution: 'Unknown',
    bitrate: 'Unknown'
  };
}

function cleanup() {
  if (hls.value) {
    hls.value.destroy();
    hls.value = null;
  }
  
  if (videoElement.value) {
    videoElement.value.src = '';
    videoElement.value.load();
  }
  
  isPlaying.value = false;
  canPlay.value = false;
  currentTime.value = 0;
  duration.value = 0;
  lastValidTime.value = 0;
  seekAttempts.value = 0;
}

function onLoadStart() {
  loading.value = true;
}

function onLoadedMetadata() {
  const video = videoElement.value;
  if (!video) return;
  
  duration.value = video.duration;
  volume.value = video.volume;
  muted.value = video.muted;
  
  // Обновляем информацию о медиа для прямых источников
  if (mediaInfo.value && video.videoWidth && video.videoHeight) {
    mediaInfo.value.resolution = `${video.videoWidth}x${video.videoHeight}`;
  }
  
  emit('durationchange', duration.value);
}

function onCanPlay() {
  loading.value = false;
  canPlay.value = true;
  emit('ready');
  
  if (props.autoplay) {
    play();
  }
}

function onPlay() {
  isPlaying.value = true;
  emit('play');
}

function onPause() {
  isPlaying.value = false;
  emit('pause');
}

function onEnded() {
  isPlaying.value = false;
  emit('ended');
  
  if (props.loop) {
    play();
  }
}

function onError(event: Event) {
  const video = event.target as HTMLVideoElement;
  const errorCode = video.error?.code;
  let errorMessage = 'Ошибка воспроизведения';
  
  switch (errorCode) {
    case MediaError.MEDIA_ERR_ABORTED:
      errorMessage = 'Воспроизведение прервано';
      break;
    case MediaError.MEDIA_ERR_NETWORK:
      errorMessage = 'Ошибка сети';
      break;
    case MediaError.MEDIA_ERR_DECODE:
      errorMessage = 'Ошибка декодирования';
      break;
    case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
      errorMessage = 'Формат не поддерживается';
      break;
  }
  
  error.value = errorMessage;
  emit('error', errorMessage);
}

function onTimeUpdate() {
  const video = videoElement.value;
  if (!video) return;
  
  currentTime.value = video.currentTime;
  emit('timeupdate', currentTime.value);
  
  // Проверяем максимальную длительность
  if (props.maxDuration && currentTime.value >= props.maxDuration) {
    pause();
    return;
  }
  
  // Обновляем последнее валидное время для anti-seek
  if (props.antiSeek) {
    lastValidTime.value = currentTime.value;
  }
}

function onSeeking() {
  if (!props.antiSeek) return;
  
  const video = videoElement.value;
  if (!video) return;
  
  const seekTime = video.currentTime;
  const allowedRange = props.allowedSeekRange || 5;
  
  // Проверяем, разрешена ли перемотка
  const isSeekAllowed = Math.abs(seekTime - lastValidTime.value) <= allowedRange;
  
  if (!isSeekAllowed) {
    seekAttempts.value++;
    emit('seekattempt', seekTime);
    
    // Возвращаем к последнему валидному времени
    video.currentTime = lastValidTime.value;
    
    // Если слишком много попыток перемотки, останавливаем воспроизведение
    if (seekAttempts.value >= maxSeekAttempts) {
      pause();
      error.value = 'Превышено количество попыток перемотки';
      emit('error', error.value);
    }
  }
}

function onSeeked() {
  if (props.antiSeek) {
    // Сбрасываем счетчик попыток при успешной перемотке
    seekAttempts.value = 0;
  }
}

async function play() {
  const video = videoElement.value;
  if (!video || !canPlay.value) return;
  
  try {
    await video.play();
  } catch (err) {
    error.value = 'Не удалось начать воспроизведение';
    emit('error', error.value);
  }
}

function pause() {
  const video = videoElement.value;
  if (!video) return;
  
  video.pause();
}

function togglePlayPause() {
  if (isPlaying.value) {
    pause();
  } else {
    play();
  }
}

function toggleMute() {
  const video = videoElement.value;
  if (!video) return;
  
  muted.value = !muted.value;
  video.muted = muted.value;
}

function onVolumeChange(event: Event) {
  const target = event.target as HTMLInputElement;
  const newVolume = parseFloat(target.value);
  
  volume.value = newVolume;
  
  const video = videoElement.value;
  if (video) {
    video.volume = newVolume;
    if (newVolume === 0) {
      muted.value = true;
      video.muted = true;
    } else if (muted.value) {
      muted.value = false;
      video.muted = false;
    }
  }
}

function formatTime(seconds: number): string {
  if (!isFinite(seconds)) return '00:00';
  
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function retry() {
  error.value = '';
  if (props.src) {
    loadMedia(props.src);
  }
}

// Expose methods for parent components
defineExpose({
  play,
  pause,
  togglePlayPause,
  getCurrentTime: () => currentTime.value,
  getDuration: () => duration.value,
  setVolume: (vol: number) => {
    volume.value = vol;
    if (videoElement.value) {
      videoElement.value.volume = vol;
    }
  },
  setMuted: (mute: boolean) => {
    muted.value = mute;
    if (videoElement.value) {
      videoElement.value.muted = mute;
    }
  }
});
</script>

<style scoped>
.hls-player {
  position: relative;
  background: #000;
  border-radius: 0.5rem;
  overflow: hidden;
}

.player-container {
  position: relative;
  width: 100%;
  height: 100%;
}

.player-video {
  width: 100%;
  height: 100%;
  display: block;
}

.custom-controls {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.8));
  padding: 1rem;
  color: white;
}

.controls-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.control-btn {
  background: none;
  border: none;
  color: white;
  font-size: 1.2rem;
  cursor: pointer;
  padding: 0.25rem;
  border-radius: 0.25rem;
  transition: background-color 0.2s;
}

.control-btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.2);
}

.control-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.time-display {
  font-family: monospace;
  font-size: 0.9rem;
  white-space: nowrap;
}

.separator {
  margin: 0 0.25rem;
  opacity: 0.7;
}

.progress-container {
  flex: 1;
  margin: 0 0.5rem;
}

.progress-bar {
  height: 4px;
  background: rgba(255, 255, 255, 0.3);
  border-radius: 2px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: #3b82f6;
  transition: width 0.1s ease;
}

.volume-slider {
  width: 80px;
}

.volume-input {
  width: 100%;
  height: 4px;
  background: rgba(255, 255, 255, 0.3);
  border-radius: 2px;
  outline: none;
  cursor: pointer;
}

.volume-input::-webkit-slider-thumb {
  appearance: none;
  width: 12px;
  height: 12px;
  background: #3b82f6;
  border-radius: 50%;
  cursor: pointer;
}

.loading-overlay,
.error-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.8);
  color: white;
  text-align: center;
}

.spinner {
  width: 40px;
  height: 40px;
  border: 4px solid rgba(255, 255, 255, 0.3);
  border-top: 4px solid #3b82f6;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-bottom: 1rem;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.error-icon {
  font-size: 3rem;
  margin-bottom: 1rem;
}

.error-message {
  margin-bottom: 1rem;
  max-width: 300px;
}

.retry-btn {
  background: #3b82f6;
  color: white;
  border: none;
  padding: 0.5rem 1rem;
  border-radius: 0.25rem;
  cursor: pointer;
  font-weight: 600;
}

.retry-btn:hover {
  background: #2563eb;
}

.media-info {
  padding: 1rem;
  background: rgba(0, 0, 0, 0.05);
  border-top: 1px solid rgba(0, 0, 0, 0.1);
}

.info-row {
  display: flex;
  justify-content: space-between;
  margin-bottom: 0.5rem;
}

.info-row:last-child {
  margin-bottom: 0;
}

.info-label {
  font-weight: 600;
  color: #374151;
}

.info-value {
  color: #6b7280;
  font-family: monospace;
}

.hls-player--loading .player-video {
  opacity: 0.5;
}
</style>




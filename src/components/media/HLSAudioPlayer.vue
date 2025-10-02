<template>
  <div class="hls-audio-player" :class="{ 'hls-audio-player--loading': loading }">
    <div class="player-container">
      <audio
        ref="audioElement"
        class="player-audio"
        :muted="muted"
        :controls="showControls && !antiSeek"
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
      
      <!-- Custom audio controls -->
      <div class="audio-controls">
        <div class="controls-main">
          <button 
            type="button" 
            class="control-btn play-pause-btn"
            @click="togglePlayPause"
            :disabled="!canPlay"
          >
            <span v-if="isPlaying" class="icon">⏸️</span>
            <span v-else class="icon">▶️</span>
          </button>
          
          <div class="time-info">
            <span class="current-time">{{ formatTime(currentTime) }}</span>
            <span class="separator">/</span>
            <span class="duration">{{ formatTime(duration) }}</span>
          </div>
          
          <div class="progress-area" :class="{ 'progress-area--disabled': antiSeek }">
            <div class="progress-track" @click="onProgressClick">
              <div 
                class="progress-fill" 
                :style="{ width: progressPercentage + '%' }"
              />
              <div 
                class="progress-thumb" 
                :style="{ left: progressPercentage + '%' }"
              />
            </div>
          </div>
          
          <div class="volume-controls">
            <button 
              type="button" 
              class="control-btn volume-btn"
              @click="toggleMute"
            >
              <span v-if="muted || volume === 0" class="icon">🔇</span>
              <span v-else-if="volume < 0.5" class="icon">🔉</span>
              <span v-else class="icon">🔊</span>
            </button>
            
            <div class="volume-slider">
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                :value="volume"
                @input="onVolumeChange"
                class="volume-input"
              />
            </div>
          </div>
        </div>
        
        <!-- Waveform visualization (placeholder) -->
        <div v-if="showWaveform" class="waveform">
          <div class="waveform-bars">
            <div 
              v-for="i in 50" 
              :key="i"
              class="waveform-bar"
              :style="{ 
                height: Math.random() * 100 + '%',
                opacity: i / 50 <= progressPercentage / 100 ? 1 : 0.3
              }"
            />
          </div>
        </div>
      </div>
      
      <!-- Loading state -->
      <div v-if="loading" class="loading-state">
        <div class="loading-spinner"></div>
        <span class="loading-text">{{ loadingText }}</span>
      </div>
      
      <!-- Error state -->
      <div v-if="error" class="error-state">
        <div class="error-icon">⚠️</div>
        <p class="error-message">{{ error }}</p>
        <button type="button" class="retry-btn" @click="retry">
          Повторить
        </button>
      </div>
    </div>
    
    <!-- Audio info -->
    <div v-if="showInfo && audioInfo" class="audio-info">
      <div class="info-grid">
        <div class="info-item">
          <span class="info-label">Формат:</span>
          <span class="info-value">{{ audioInfo.format }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">Битрейт:</span>
          <span class="info-value">{{ audioInfo.bitrate }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">Частота:</span>
          <span class="info-value">{{ audioInfo.sampleRate }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">Каналы:</span>
          <span class="info-value">{{ audioInfo.channels }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import Hls from 'hls.js';

interface Props {
  src?: string;
  autoplay?: boolean;
  muted?: boolean;
  loop?: boolean;
  antiSeek?: boolean;
  showControls?: boolean;
  showInfo?: boolean;
  showWaveform?: boolean;
  maxDuration?: number;
  allowedSeekRange?: number;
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
  showWaveform: false,
  loadingText: 'Загрузка аудио...'
});

const emit = defineEmits<Emits>();

const audioElement = ref<HTMLAudioElement | null>(null);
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

const audioInfo = ref<{
  format: string;
  bitrate: string;
  sampleRate: string;
  channels: string;
} | null>(null);

const progressPercentage = computed(() => {
  if (duration.value === 0) return 0;
  return (currentTime.value / duration.value) * 100;
});

watch(() => props.src, (newSrc) => {
  if (newSrc) {
    loadAudio(newSrc);
  } else {
    cleanup();
  }
});

watch(() => props.muted, (newMuted) => {
  muted.value = newMuted;
  if (audioElement.value) {
    audioElement.value.muted = newMuted;
  }
});

onMounted(() => {
  if (props.src) {
    loadAudio(props.src);
  }
});

onUnmounted(() => {
  cleanup();
});

async function loadAudio(src: string) {
  cleanup();
  loading.value = true;
  error.value = '';
  canPlay.value = false;
  
  const audio = audioElement.value;
  if (!audio) return;
  
  try {
    if (src.endsWith('.m3u8')) {
      await loadHLS(src, audio);
    } else {
      await loadDirect(src, audio);
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Ошибка загрузки аудио';
    emit('error', error.value);
  } finally {
    loading.value = false;
  }
}

async function loadHLS(src: string, audio: HTMLAudioElement) {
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
    console.log('HLS audio manifest parsed:', data);
    audioInfo.value = {
      format: 'HLS',
      bitrate: data.levels?.[0]?.bitrate ? `${Math.round(data.levels[0].bitrate / 1000)}kbps` : 'Unknown',
      sampleRate: 'Unknown',
      channels: 'Unknown'
    };
  });
  
  hls.value.on(Hls.Events.ERROR, (event, data) => {
    console.error('HLS audio error:', data);
    if (data.fatal) {
      switch (data.type) {
        case Hls.ErrorTypes.NETWORK_ERROR:
          error.value = 'Ошибка сети при загрузке HLS аудио';
          break;
        case Hls.ErrorTypes.MEDIA_ERROR:
          error.value = 'Ошибка декодирования аудио';
          break;
        default:
          error.value = 'Критическая ошибка HLS аудио';
          break;
      }
      emit('error', error.value);
    }
  });
  
  hls.value.loadSource(src);
  hls.value.attachMedia(audio);
}

async function loadDirect(src: string, audio: HTMLAudioElement) {
  audio.src = src;
  
  const extension = src.split('.').pop()?.toLowerCase();
  audioInfo.value = {
    format: extension?.toUpperCase() || 'Unknown',
    bitrate: 'Unknown',
    sampleRate: 'Unknown',
    channels: 'Unknown'
  };
}

function cleanup() {
  if (hls.value) {
    hls.value.destroy();
    hls.value = null;
  }
  
  if (audioElement.value) {
    audioElement.value.src = '';
    audioElement.value.load();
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
  const audio = audioElement.value;
  if (!audio) return;
  
  duration.value = audio.duration;
  volume.value = audio.volume;
  muted.value = audio.muted;
  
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
  const audio = event.target as HTMLAudioElement;
  const errorCode = audio.error?.code;
  let errorMessage = 'Ошибка воспроизведения аудио';
  
  switch (errorCode) {
    case MediaError.MEDIA_ERR_ABORTED:
      errorMessage = 'Воспроизведение прервано';
      break;
    case MediaError.MEDIA_ERR_NETWORK:
      errorMessage = 'Ошибка сети';
      break;
    case MediaError.MEDIA_ERR_DECODE:
      errorMessage = 'Ошибка декодирования аудио';
      break;
    case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
      errorMessage = 'Аудио формат не поддерживается';
      break;
  }
  
  error.value = errorMessage;
  emit('error', errorMessage);
}

function onTimeUpdate() {
  const audio = audioElement.value;
  if (!audio) return;
  
  currentTime.value = audio.currentTime;
  emit('timeupdate', currentTime.value);
  
  if (props.maxDuration && currentTime.value >= props.maxDuration) {
    pause();
    return;
  }
  
  if (props.antiSeek) {
    lastValidTime.value = currentTime.value;
  }
}

function onSeeking() {
  if (!props.antiSeek) return;
  
  const audio = audioElement.value;
  if (!audio) return;
  
  const seekTime = audio.currentTime;
  const allowedRange = props.allowedSeekRange || 5;
  
  const isSeekAllowed = Math.abs(seekTime - lastValidTime.value) <= allowedRange;
  
  if (!isSeekAllowed) {
    seekAttempts.value++;
    emit('seekattempt', seekTime);
    
    audio.currentTime = lastValidTime.value;
    
    if (seekAttempts.value >= maxSeekAttempts) {
      pause();
      error.value = 'Превышено количество попыток перемотки';
      emit('error', error.value);
    }
  }
}

function onSeeked() {
  if (props.antiSeek) {
    seekAttempts.value = 0;
  }
}

function onProgressClick(event: MouseEvent) {
  if (props.antiSeek || !canPlay.value) return;
  
  const progressArea = event.currentTarget as HTMLElement;
  const rect = progressArea.getBoundingClientRect();
  const clickX = event.clientX - rect.left;
  const percentage = clickX / rect.width;
  const newTime = percentage * duration.value;
  
  const audio = audioElement.value;
  if (audio) {
    audio.currentTime = newTime;
  }
}

async function play() {
  const audio = audioElement.value;
  if (!audio || !canPlay.value) return;
  
  try {
    await audio.play();
  } catch (err) {
    error.value = 'Не удалось начать воспроизведение аудио';
    emit('error', error.value);
  }
}

function pause() {
  const audio = audioElement.value;
  if (!audio) return;
  
  audio.pause();
}

function togglePlayPause() {
  if (isPlaying.value) {
    pause();
  } else {
    play();
  }
}

function toggleMute() {
  const audio = audioElement.value;
  if (!audio) return;
  
  muted.value = !muted.value;
  audio.muted = muted.value;
}

function onVolumeChange(event: Event) {
  const target = event.target as HTMLInputElement;
  const newVolume = parseFloat(target.value);
  
  volume.value = newVolume;
  
  const audio = audioElement.value;
  if (audio) {
    audio.volume = newVolume;
    if (newVolume === 0) {
      muted.value = true;
      audio.muted = true;
    } else if (muted.value) {
      muted.value = false;
      audio.muted = false;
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
    loadAudio(props.src);
  }
}

defineExpose({
  play,
  pause,
  togglePlayPause,
  getCurrentTime: () => currentTime.value,
  getDuration: () => duration.value,
  setVolume: (vol: number) => {
    volume.value = vol;
    if (audioElement.value) {
      audioElement.value.volume = vol;
    }
  },
  setMuted: (mute: boolean) => {
    muted.value = mute;
    if (audioElement.value) {
      audioElement.value.muted = mute;
    }
  }
});
</script>

<style scoped>
.hls-audio-player {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 0.75rem;
  overflow: hidden;
}

.player-container {
  position: relative;
}

.player-audio {
  display: none; /* Hide default audio element */
}

.audio-controls {
  padding: 1.5rem;
}

.controls-main {
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-bottom: 1rem;
}

.control-btn {
  background: #3b82f6;
  border: none;
  color: white;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.2rem;
  transition: all 0.2s;
  box-shadow: 0 2px 4px rgba(59, 130, 246, 0.3);
}

.control-btn:hover:not(:disabled) {
  background: #2563eb;
  transform: translateY(-1px);
  box-shadow: 0 4px 8px rgba(59, 130, 246, 0.4);
}

.control-btn:disabled {
  background: #9ca3af;
  cursor: not-allowed;
  transform: none;
  box-shadow: none;
}

.play-pause-btn {
  width: 56px;
  height: 56px;
  font-size: 1.4rem;
}

.time-info {
  font-family: 'SF Mono', Monaco, 'Cascadia Code', 'Roboto Mono', Consolas, 'Courier New', monospace;
  font-size: 0.9rem;
  color: #374151;
  white-space: nowrap;
  min-width: 80px;
}

.separator {
  margin: 0 0.25rem;
  opacity: 0.5;
}

.progress-area {
  flex: 1;
  margin: 0 1rem;
}

.progress-area--disabled {
  pointer-events: none;
  opacity: 0.7;
}

.progress-track {
  position: relative;
  height: 6px;
  background: #e5e7eb;
  border-radius: 3px;
  cursor: pointer;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #3b82f6, #1d4ed8);
  border-radius: 3px;
  transition: width 0.1s ease;
}

.progress-thumb {
  position: absolute;
  top: 50%;
  width: 16px;
  height: 16px;
  background: #3b82f6;
  border: 2px solid white;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
  transition: left 0.1s ease;
}

.volume-controls {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.volume-btn {
  width: 36px;
  height: 36px;
  font-size: 1rem;
}

.volume-slider {
  width: 80px;
}

.volume-input {
  width: 100%;
  height: 4px;
  background: #e5e7eb;
  border-radius: 2px;
  outline: none;
  cursor: pointer;
  appearance: none;
}

.volume-input::-webkit-slider-thumb {
  appearance: none;
  width: 16px;
  height: 16px;
  background: #3b82f6;
  border-radius: 50%;
  cursor: pointer;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
}

.volume-input::-moz-range-thumb {
  width: 16px;
  height: 16px;
  background: #3b82f6;
  border-radius: 50%;
  cursor: pointer;
  border: none;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
}

.waveform {
  margin-top: 1rem;
  height: 60px;
  background: #f1f5f9;
  border-radius: 0.5rem;
  padding: 0.5rem;
  overflow: hidden;
}

.waveform-bars {
  display: flex;
  align-items: end;
  height: 100%;
  gap: 1px;
}

.waveform-bar {
  flex: 1;
  background: #3b82f6;
  border-radius: 1px;
  min-height: 2px;
  transition: opacity 0.3s ease;
}

.loading-state,
.error-state {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2rem;
  text-align: center;
  gap: 1rem;
}

.loading-spinner {
  width: 24px;
  height: 24px;
  border: 3px solid #e5e7eb;
  border-top: 3px solid #3b82f6;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.loading-text {
  color: #6b7280;
  font-size: 0.9rem;
}

.error-state {
  flex-direction: column;
  color: #dc2626;
}

.error-icon {
  font-size: 2rem;
}

.error-message {
  margin: 0.5rem 0;
  max-width: 300px;
}

.retry-btn {
  background: #dc2626;
  color: white;
  border: none;
  padding: 0.5rem 1rem;
  border-radius: 0.375rem;
  cursor: pointer;
  font-weight: 600;
  transition: background-color 0.2s;
}

.retry-btn:hover {
  background: #b91c1c;
}

.audio-info {
  background: #f8fafc;
  border-top: 1px solid #e2e8f0;
  padding: 1rem 1.5rem;
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 0.75rem;
}

.info-item {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.info-label {
  font-size: 0.8rem;
  font-weight: 600;
  color: #6b7280;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.info-value {
  font-family: 'SF Mono', Monaco, 'Cascadia Code', 'Roboto Mono', Consolas, 'Courier New', monospace;
  font-size: 0.9rem;
  color: #374151;
}

.hls-audio-player--loading {
  opacity: 0.7;
}
</style>




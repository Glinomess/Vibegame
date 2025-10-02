<template>
  <audio 
    ref="el" 
    :controls="false" 
    :preload="'none'"
    :disablePictureInPicture="true"
    :controlsList="'nodownload nofullscreen noremoteplayback'"
    class="w-full"
    @contextmenu.prevent
    @dragstart.prevent
    @selectstart.prevent
    @seeking.prevent
    @seeked.prevent
  ></audio>
</template>
<script setup lang="ts">
import Hls from 'hls.js';
import { onMounted, onUnmounted, ref, watch, nextTick } from 'vue';
import { preventSeek, isSignedUrl, getSignedUrl, signedUrlCache } from '@/utils/media';
import { getServerTime, fastResyncBeforeMediaPlay } from '@/utils/time';

const props = defineProps<{ src: string | null; playing?: boolean }>();
const el = ref<HTMLAudioElement | null>(null);
let hls: Hls | null = null;
let preventSeekCleanup: (() => void) | null = null;

function detach() {
  if (hls) {
    hls.destroy();
    hls = null;
  }
  if (preventSeekCleanup) {
    preventSeekCleanup();
    preventSeekCleanup = null;
  }
  if (el.value) {
    el.value.pause();
    el.value.removeAttribute('src');
    el.value.src = '';
    el.value.load();
  }
}

// Handle media:stop event - clear src and stop playback
function handleMediaStop() {
  if (el.value) {
    el.value.pause();
    el.value.removeAttribute('src');
    el.value.src = '';
    el.value.load();
  }
}

async function attachSource(src: string | null) {
  if (!el.value) return;
  const audio = el.value;
  detach();
  if (!src) return;
  
  // Быстрый ресинк перед media:play для синхронизации ≤100мс
  if (props.playing) {
    const resyncSuccess = await fastResyncBeforeMediaPlay();
    if (!resyncSuccess) {
      console.warn('Fast resync failed, proceeding with media playback');
    }
  }
  
  // Проверяем кеш для подписанных URL
  let finalSrc = src;
  if (!isSignedUrl(src)) {
    const cachedUrl = signedUrlCache.get(src);
    if (cachedUrl) {
      finalSrc = cachedUrl;
    } else {
      // Получаем подписанный URL и кешируем его
      try {
        finalSrc = await getSignedUrl(src, 'play');
        signedUrlCache.set(src, finalSrc, 120); // 2 минуты TTL
        console.log('✅ Audio: Got signed URL for', src.substring(0, 50) + '...');
      } catch (error) {
        console.error('❌ Audio: Failed to get signed URL for', src, error);
        // Не используем оригинальный URL, так как он может быть небезопасным
        finalSrc = '';
      }
    }
  }
  
  if (!finalSrc) {
    console.error('❌ Audio: No valid source URL available');
    return;
  }

  if (Hls.isSupported() && finalSrc.endsWith('.m3u8')) {
    hls = new Hls({ lowLatencyMode: true });
    hls.loadSource(finalSrc);
    hls.attachMedia(audio);
    console.log('✅ Audio: HLS source loaded');
  } else {
    audio.src = finalSrc;
    console.log('✅ Audio: Direct source loaded');
  }
  preventSeekCleanup = preventSeek(audio);
  if (props.playing) {
    try {
      await audio.play();
      console.log('✅ Audio: Playback started successfully');
    } catch (error) {
      console.error('❌ Audio: Playback failed:', error);
    }
  }
}

function syncPlayback(playing?: boolean) {
  const audio = el.value;
  if (!audio) return;
  
  if (playing) {
    // Ensure audio is ready for synchronized playback
    if (audio.readyState >= 2) { // HAVE_CURRENT_DATA
      audio.play().catch((error) => {
        console.warn('audio play blocked', error);
      });
    } else {
      // Wait for audio to be ready
      const onCanPlay = () => {
        audio.removeEventListener('canplay', onCanPlay);
        audio.play().catch((error) => {
          console.warn('audio play blocked', error);
        });
      };
      audio.addEventListener('canplay', onCanPlay);
    }
  } else {
    audio.pause();
  }
}

onMounted(() => {
  attachSource(props.src ?? null);
  
  // Listen for media:stop events
  const handleMediaStopEvent = () => {
    handleMediaStop();
  };
  window.addEventListener('media:stop', handleMediaStopEvent);
  
  // Cleanup listener on unmount
  onUnmounted(() => {
    window.removeEventListener('media:stop', handleMediaStopEvent);
  });
});

onUnmounted(() => {
  detach();
});

watch(() => props.src, (src) => {
  attachSource(src ?? null);
});

watch(() => props.playing, (value) => {
  syncPlayback(value);
});

defineExpose({
  play: () => syncPlayback(true),
  pause: () => syncPlayback(false),
  stop: () => handleMediaStop(),
});
</script>

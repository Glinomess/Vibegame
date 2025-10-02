import { defineStore } from 'pinia';
import { performFastResync, shouldResyncBeforeMedia } from '@/utils/ws';
import { getServerTime } from '@/utils/time';
import { trackMediaPlay, trackMediaDesync, trackMediaSync } from '@/utils/analytics';
import { useRoomStore } from './room';
import { retryWithBackoff } from '@/utils/error-handling';

export type MediaAsset = {
  id: string;
  kind: 'audio' | 'video' | 'image';
  src: string;
  poster?: string;
  durationMs?: number;
  metadata?: Record<string, unknown>;
};

interface MediaState {
  assets: Record<string, MediaAsset>;
  current: MediaAsset | null;
  playing: boolean;
  serverTimeMs: number | null;
  startMs: number | null;
  durationMs: number | null;
  prefetchedAssets: Set<string>;
  scheduledPlayTime: number | null;
  isSynchronized: boolean;
}

export const useMediaStore = defineStore('media', {
  state: (): MediaState => ({
    assets: {},
    current: null,
    playing: false,
    serverTimeMs: null,
    startMs: null,
    durationMs: null,
    prefetchedAssets: new Set(),
    scheduledPlayTime: null,
    isSynchronized: false,
  }),
  actions: {
    reset() {
      this.assets = {};
      this.current = null;
      this.playing = false;
      this.serverTimeMs = null;
      this.startMs = null;
      this.durationMs = null;
      this.prefetchedAssets.clear();
      this.scheduledPlayTime = null;
      this.isSynchronized = false;
    },
    handlePrefetch(payload: { assets: MediaAsset[] }) {
      if (!payload?.assets) return;
      const map = { ...this.assets };
      const prefetched = new Set(this.prefetchedAssets);
      
      payload.assets.forEach((asset) => {
        map[asset.id] = asset;
        prefetched.add(asset.id);
        
        // Preload the media for faster playback
        this.preloadMedia(asset);
      });
      
      this.assets = map;
      this.prefetchedAssets = prefetched;
    },
    async handlePlay(payload: { clipId: string; serverTime: number; startMs: number; durationMs: number; signedUrl: string }) {
      try {
        await retryWithBackoff(
          () => this.performMediaPlay(payload),
          {
            operation: 'media-play',
            component: 'media-store',
            timestamp: Date.now(),
            retryCount: 0,
          },
          {
            maxAttempts: 2,
            baseDelay: 500,
            maxDelay: 2000,
          }
        );
      } catch (error) {
        console.error('Media play failed after retries:', error);
        this.playing = false;
        this.scheduledPlayTime = null;
        this.isSynchronized = false;
        this.current = null;
      }
    },

    async performMediaPlay(payload: { clipId: string; serverTime: number; startMs: number; durationMs: number; signedUrl: string }) {
      const asset = this.assets[payload.clipId];
      
      // Обновляем asset с подписанным URL
      if (asset) {
        const updatedAsset = { ...asset, src: payload.signedUrl };
        this.assets = { ...this.assets, [payload.clipId]: updatedAsset };
        this.current = updatedAsset;
        
        // Проверяем валидность подписанного URL
        if (!payload.signedUrl || payload.signedUrl === '') {
          throw new Error(`Empty signed URL for clipId: ${payload.clipId}`);
        }
        
        // Проверяем, что URL подписан
        if (!payload.signedUrl.includes('X-Amz-Signature')) {
          console.warn('⚠️ Media Warning: URL may not be signed for clipId:', payload.clipId);
        }
        
        console.log('✅ Media asset found and updated:', {
          clipId: payload.clipId,
          assetId: asset.id,
          hasSignedUrl: !!payload.signedUrl,
          urlLength: payload.signedUrl?.length || 0
        });
      } else {
        throw new Error(`Asset not found for clipId: ${payload.clipId}`);
      }
      
      this.serverTimeMs = payload.serverTime;
      this.startMs = payload.startMs;
      this.durationMs = payload.durationMs;
      
      // Check if we need to resync before playing
      let resyncDuration = 0;
      if (shouldResyncBeforeMedia()) {
        console.log('🔄 Time drift detected, performing fast resync before media play...');
        
        // Track media desync event
        const roomStore = useRoomStore();
        if (roomStore.room && asset) {
          const driftMs = Math.abs(getServerTime() - payload.serverTime);
          trackMediaDesync({
            room_id: roomStore.room.id,
            room_code: roomStore.room.code,
            clip_id: payload.clipId,
            media_type: asset.kind,
            drift_ms: driftMs,
            sync_latency_ms: Date.now() - payload.serverTime,
          });
        }
        
        resyncDuration = await performFastResync();
        console.log(`✅ Fast resync completed in ${resyncDuration}ms`);
      } else {
        console.log('✅ Time sync is stable, no resync needed');
      }
      
      // Calculate synchronized play time using serverTime + offset
      if (asset) {
        const currentServerTime = getServerTime();
        const delay = Math.max(0, payload.serverTime - currentServerTime);
        
        this.scheduledPlayTime = payload.serverTime;
        this.isSynchronized = true;
        
        console.log(`Scheduling media play in ${delay}ms (target: ${payload.serverTime}, current: ${currentServerTime}, offset: ${getServerTime() - Date.now()}ms)`);
        
        // Track media play event with synchronization details
        const roomStore = useRoomStore();
        if (roomStore.room) {
          trackMediaPlay({
            room_id: roomStore.room.id,
            room_code: roomStore.room.code,
            clip_id: payload.clipId,
            media_type: asset.kind,
            duration_ms: payload.durationMs,
            synchronized: true,
            server_time_ms: payload.serverTime,
          });
        }
        
        // Schedule the actual play with precise timing
        setTimeout(() => {
          this.playing = true;
          const actualPlayTime = getServerTime();
          const syncAccuracy = Math.abs(actualPlayTime - payload.serverTime);
          
          // Детальная диагностика синхронизации
          console.log(`🎵 Media play triggered:`, {
            actualTime: actualPlayTime,
            targetTime: payload.serverTime,
            accuracy: `${syncAccuracy}ms`,
            delay: `${delay}ms`,
            resyncDuration: `${resyncDuration}ms`,
            offset: `${getServerTime() - Date.now()}ms`
          });
          
          // Предупреждение о плохой синхронизации
          if (syncAccuracy > 100) {
            console.warn(`⚠️ Poor sync accuracy: ${syncAccuracy}ms (target: ≤100ms)`);
          } else if (syncAccuracy > 50) {
            console.warn(`⚠️ Moderate sync accuracy: ${syncAccuracy}ms (target: ≤100ms)`);
          } else {
            console.log(`✅ Excellent sync accuracy: ${syncAccuracy}ms`);
          }
          
          // Track synchronization accuracy
          const roomStore = useRoomStore();
          if (roomStore.room && asset) {
            trackMediaSync({
              room_id: roomStore.room.id,
              room_code: roomStore.room.code,
              clip_id: payload.clipId,
              media_type: asset.kind,
              target_time_ms: payload.serverTime,
              actual_time_ms: actualPlayTime,
              sync_accuracy_ms: syncAccuracy,
              resync_duration_ms: resyncDuration,
              offset_ms: getServerTime() - Date.now(),
            });
          }
        }, delay);
      } else {
        // Fallback to immediate play if no asset found
        this.playing = false;
        this.scheduledPlayTime = null;
        this.isSynchronized = false;
        
        console.warn(`Media asset not found for clipId: ${payload.clipId}`);
      }
    },
    handleStop(payload?: { clipId?: string; reason: string }) {
      this.playing = false;
      this.serverTimeMs = null;
      this.startMs = null;
      this.durationMs = null;
      this.scheduledPlayTime = null;
      this.isSynchronized = false;
      this.current = null;
      
      // Очищаем prefetched assets при остановке
      this.prefetchedAssets.clear();
      
      // Emit event to notify players to stop and clear src
      window.dispatchEvent(new CustomEvent('media:stop', { 
        detail: { 
          clipId: payload?.clipId,
          reason: payload?.reason || 'unknown'
        } 
      }));
      
      console.log(`Media stopped: ${payload?.reason || 'unknown reason'}`);
    },
    ensureAsset(asset: MediaAsset) {
      this.assets = { ...this.assets, [asset.id]: asset };
    },
    preloadMedia(asset: MediaAsset) {
      // Create a hidden media element to preload the content
      if (asset.kind === 'audio') {
        const audio = new Audio();
        audio.preload = 'metadata';
        audio.src = asset.src;
        audio.load();
        
        // Clean up after a short time to avoid memory issues
        setTimeout(() => {
          audio.src = '';
          audio.load();
        }, 10000);
      } else if (asset.kind === 'video') {
        const video = document.createElement('video');
        video.preload = 'metadata';
        video.src = asset.src;
        if (asset.poster) {
          video.poster = asset.poster;
        }
        video.load();
        
        // Clean up after a short time to avoid memory issues
        setTimeout(() => {
          video.src = '';
          video.load();
        }, 10000);
      }
    },
  },
});

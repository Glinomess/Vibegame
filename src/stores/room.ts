import { defineStore } from 'pinia';
import { apiPost, apiGet, toRoomCode, ApiError } from '@/utils/api';
import { initWS, startTimeSync, storeRoomState, clearStoredRoomState } from '@/utils/ws';
import { useRoundStore } from './round';
import { useScoreStore } from './score';
import { useMediaStore } from './media';
import { trackRoomCreated, trackPlayerJoined, identifyUser } from '@/utils/analytics';
import { trackFunnelCreation } from '@/utils/funnel';
import { updateUserContext, updateRoomContext } from '@/utils/sentry';
import { retryWithBackoff } from '@/utils/error-handling';

type ServerTeam = {
  id: string;
  name: string;
  score: number;
  color?: string | null;
};

type ServerRoom = {
  id: string;
  code: string;
  status: string;
  locale: string;
  teams: ServerTeam[];
};

type JoinResponse = {
  membershipId: string;
  me: { id: string; name?: string; role: string; teamId?: string | null };
  room: ServerRoom;
};

type Role = 'host' | 'player' | 'spectator';

export interface Team {
  id: string;
  name: string;
  score: number;
  color?: string;
}

export interface RoomState {
  room: {
    id: string;
    code: string;
    status: 'lobby' | 'playing' | 'finished';
    locale: string;
    teams: Team[];
  } | null;
  me: {
    id: string;
    name: string;
    role: Role;
    teamId?: string | null;
  } | null;
  membershipId: string | null;
  loading: boolean;
  error: string | null;
  isJoining: boolean;
  participantName: string;
  socketRoomId: string | null;
}

function mapRoom(room: ServerRoom): RoomState['room'] {
  const status = room.status.toLowerCase();
  return {
    id: room.id,
    code: room.code,
    status: status === 'playing' ? 'playing' : status === 'finished' ? 'finished' : 'lobby',
    locale: room.locale,
    teams: room.teams
      .map((team) => ({
        id: team.id,
        name: team.name,
        score: team.score,
        color: team.color ?? undefined,
      }))
      .sort((a, b) => b.score - a.score),
  };
}

let socketHandlersBound = false;

export const useRoomStore = defineStore('room', {
  state: (): RoomState => ({
    room: null,
    me: null,
    membershipId: null,
    loading: false,
    error: null,
    isJoining: false,
    participantName: '',
    socketRoomId: null,
  }),
  actions: {
    reset() {
      this.room = null;
      this.me = null;
      this.membershipId = null;
      this.error = null;
      this.loading = false;
      this.isJoining = false;
      this.participantName = '';
      this.socketRoomId = null;
      useScoreStore().reset();
      useRoundStore().reset();
      useMediaStore().reset();
      clearStoredRoomState();
    },
    setRoom(room: ServerRoom) {
      const scoreStore = useScoreStore();
      const mapped = mapRoom(room);
      scoreStore.reset();
      if (mapped) {
        mapped.teams.forEach((team) => scoreStore.set(team.id, team.score));
      }
      this.room = mapped;
    },
    setError(message: string | null) {
      this.error = message;
    },
    setMe(me: RoomState['me']) {
      this.me = me;
    },
    async createRoom(payload: { name: string; teamName?: string; locale?: string }) {
      this.loading = true;
      this.error = null;
      
      try {
        // Create room with retry logic
        const roomInfo = await retryWithBackoff(
          () => apiPost<{ id: string; code: string; locale: string }>('/api/rooms', {
            locale: payload.locale ?? 'ru'
          }, {
            context: {
              operation: 'create-room',
              component: 'room-store',
            },
            retryConfig: {
              maxAttempts: 3,
              baseDelay: 1000,
            }
          }),
          {
            operation: 'create-room',
            component: 'room-store',
            timestamp: Date.now(),
            retryCount: 0,
          }
        );

        // Join room with retry logic
        const join = await retryWithBackoff(
          () => apiPost<JoinResponse>(`/api/rooms/${roomInfo.id}/join`, {
            name: payload.name,
            role: 'host',
            teamName: payload.teamName,
          }, {
            context: {
              operation: 'join-room',
              component: 'room-store',
              roomId: roomInfo.id,
            },
            retryConfig: {
              maxAttempts: 3,
              baseDelay: 1000,
            }
          }),
          {
            operation: 'join-room',
            component: 'room-store',
            roomId: roomInfo.id,
            timestamp: Date.now(),
            retryCount: 0,
          }
        );

        this.membershipId = join.membershipId;
        this.me = {
          id: join.me.id,
          name: payload.name,
          role: 'host',
          teamId: join.me.teamId ?? null,
        };
        this.participantName = payload.name;
        this.setRoom(join.room);
        
        // Store room state for reconnection
        storeRoomState(join.room.code, join.me.id, join.me.id);
        
        // Update Sentry context
        updateUserContext({
          id: join.me.id,
          name: payload.name,
          role: 'host',
          teamName: payload.teamName,
        });
        
        updateRoomContext({
          id: join.room.id,
          code: join.room.code,
          locale: join.room.locale,
        });
        
        // Track analytics events
        identifyUser(join.me.id, {
          name: payload.name,
          role: 'host',
          team_name: payload.teamName,
        });
        
        trackRoomCreated({
          room_id: join.room.id,
          room_code: join.room.code,
          locale: join.room.locale,
          host_name: payload.name,
          team_name: payload.teamName,
        });
        
        // Track funnel creation step
        trackFunnelCreation({
          room_id: join.room.id,
          room_code: join.room.code,
          locale: join.room.locale,
          host_name: payload.name,
          team_name: payload.teamName,
        });
        
        trackPlayerJoined({
          room_id: join.room.id,
          room_code: join.room.code,
          player_name: payload.name,
          role: 'host',
          team_name: payload.teamName,
          team_id: join.me.teamId || undefined,
        });
        
        await this.ensureSocket();
      } catch (error: any) {
        if (error instanceof ApiError) {
          if (error.status === 429) {
            this.error = 'Слишком много попыток создания комнаты. Подождите немного и попробуйте снова.';
          } else if (error.status >= 500) {
            this.error = 'Ошибка сервера. Попробуйте создать комнату позже.';
          } else {
            this.error = (error.body as any)?.error ?? error.message ?? 'Не удалось создать комнату';
          }
        } else {
          this.error = error?.message ?? 'Не удалось создать комнату';
        }
        throw error;
      } finally {
        this.loading = false;
      }
    },
    async joinByCode(payload: { code: string; name: string; role?: Role; teamName?: string }) {
      this.isJoining = true;
      this.error = null;
      
      try {
        const code = toRoomCode(payload.code);
        
        // Join room with retry logic
        const join = await retryWithBackoff(
          () => apiPost<JoinResponse>(`/api/rooms/code/${code}/join`, {
            name: payload.name,
            role: payload.role ?? 'player',
            teamName: payload.teamName,
          }, {
            context: {
              operation: 'join-room-by-code',
              component: 'room-store',
            },
            retryConfig: {
              maxAttempts: 3,
              baseDelay: 1000,
            }
          }),
          {
            operation: 'join-room-by-code',
            component: 'room-store',
            timestamp: Date.now(),
            retryCount: 0,
          }
        );

        this.membershipId = join.membershipId;
        this.me = {
          id: join.me.id,
          name: payload.name,
          role: payload.role ?? 'player',
          teamId: join.me.teamId ?? null,
        };
        this.participantName = payload.name;
        this.setRoom(join.room);
        
        // Store room state for reconnection
        storeRoomState(join.room.code, join.me.id, join.me.id);
        
        // Track analytics events
        identifyUser(join.me.id, {
          name: payload.name,
          role: payload.role ?? 'player',
          team_name: payload.teamName,
        });
        
        trackPlayerJoined({
          room_id: join.room.id,
          room_code: join.room.code,
          player_name: payload.name,
          role: payload.role ?? 'player',
          team_name: payload.teamName,
          team_id: join.me.teamId || undefined,
        });
        
        // Try to establish WebSocket connection with timeout
        try {
          await Promise.race([
            this.ensureSocket(),
            new Promise((_, reject) => 
              setTimeout(() => reject(new Error('WebSocket connection timeout')), 10000)
            )
          ]);
        } catch (wsError: any) {
          console.warn('WebSocket connection failed, but room join succeeded:', wsError);
          // Don't throw here - user can still use the room, just without real-time updates
          this.error = 'Подключение к комнате успешно, но синхронизация в реальном времени недоступна. Попробуйте обновить страницу.';
        }
      } catch (error: any) {
        if (error instanceof ApiError) {
          if (error.status === 404) {
            this.error = 'Комната не найдена. Проверьте код комнаты.';
          } else if (error.status === 429) {
            this.error = 'Слишком много попыток. Подождите немного и попробуйте снова.';
          } else if (error.status >= 500) {
            this.error = 'Ошибка сервера. Попробуйте присоединиться позже.';
          } else {
            this.error = (error.body as any)?.error ?? error.message ?? 'Не удалось присоединиться к комнате';
          }
        } else {
          this.error = error?.message ?? 'Не удалось присоединиться к комнате';
        }
        throw error;
      } finally {
        this.isJoining = false;
      }
    },
    async fetchRoomByCode(code: string) {
      this.loading = true;
      this.error = null;
      
      try {
        const result = await retryWithBackoff(
          () => apiGet<ServerRoom>(`/api/rooms/code/${toRoomCode(code)}`, {
            context: {
              operation: 'fetch-room-by-code',
              component: 'room-store',
            },
            retryConfig: {
              maxAttempts: 3,
              baseDelay: 1000,
            }
          }),
          {
            operation: 'fetch-room-by-code',
            component: 'room-store',
            timestamp: Date.now(),
            retryCount: 0,
          }
        );
        
        this.setRoom(result);
      } catch (error: any) {
        if (error instanceof ApiError) {
          if (error.status === 404) {
            this.error = 'Комната не найдена. Проверьте код комнаты.';
          } else if (error.status >= 500) {
            this.error = 'Ошибка сервера. Попробуйте позже.';
          } else {
            this.error = (error.body as any)?.error ?? error.message ?? 'Комната не найдена';
          }
        } else {
          this.error = error?.message ?? 'Комната не найдена';
        }
        throw error;
      } finally {
        this.loading = false;
      }
    },
    async ensureSocket() {
      if (!this.room || !this.me) return;
      const socket = initWS();
      if (!socketHandlersBound) {
        const roundStore = useRoundStore();
        const scoreStore = useScoreStore();
        const mediaStore = useMediaStore();
        
        // Bind round store handlers
        roundStore.bindWebSocketHandlers();
        
        socket.on('room:update', (room: ServerRoom) => {
          this.setRoom(room);
        });
        socket.on('match:score', (payload: { teamId: string; scoreDelta: number }) => {
          scoreStore.apply(payload.teamId, payload.scoreDelta);
        });
        socket.on('media:prefetch', (payload: any) => {
          mediaStore.handlePrefetch(payload);
        });
        socket.on('media:play', async (payload: any) => {
          await mediaStore.handlePlay(payload);
        });
        socket.on('media:stop', (payload: any) => {
          mediaStore.handleStop(payload);
        });
        socketHandlersBound = true;
      }

      if (this.socketRoomId !== this.room.id) {
        socket.emit('room:join', { roomId: this.room.id, participantId: this.me.id }, (ack: any) => {
          if (!ack?.ok) {
            console.warn('room:join failed', ack);
          }
        });
        this.socketRoomId = this.room.id;
        
        // Start time synchronization
        startTimeSync();
      }
    },
  },
});

import { defineStore } from 'pinia';
import { trackScoreUpdated } from '@/utils/analytics';
import { useRoomStore } from './room';

export const useScoreStore = defineStore('score', {
  state: () => ({ byTeam: {} as Record<string, number> }),
  actions: {
    reset() {
      this.byTeam = {};
    },
    set(teamId: string, value: number) {
      this.byTeam[teamId] = value;
    },
    add(teamId: string, delta: number) {
      this.byTeam[teamId] = (this.byTeam[teamId] ?? 0) + delta;
    },
    apply(teamId: string, delta: number) {
      if (!teamId) return;
      this.add(teamId, delta);
      
      // Track score updated event
      const roomStore = useRoomStore();
      if (roomStore.room && delta !== 0) {
        const team = roomStore.room.teams.find(t => t.id === teamId);
        trackScoreUpdated({
          room_id: roomStore.room.id,
          room_code: roomStore.room.code,
          team_id: teamId,
          team_name: team?.name || 'Unknown',
          score_delta: delta,
          new_score: this.byTeam[teamId],
          reason: delta > 0 ? 'answer_correct' : 'answer_incorrect',
        });
      }
    },
  },
});

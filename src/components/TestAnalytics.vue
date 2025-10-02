<template>
  <div class="p-4 bg-gray-100 rounded-lg">
    <h3 class="text-lg font-semibold mb-4">Analytics Test</h3>
    <div class="space-y-2">
      <button 
        @click="testRoomCreated" 
        class="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
      >
        Test Room Created
      </button>
      <button 
        @click="testPlayerJoined" 
        class="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600"
      >
        Test Player Joined
      </button>
      <button 
        @click="testRoundStarted" 
        class="px-4 py-2 bg-yellow-500 text-white rounded hover:bg-yellow-600"
      >
        Test Round Started
      </button>
      <button 
        @click="testAnswerSubmitted" 
        class="px-4 py-2 bg-purple-500 text-white rounded hover:bg-purple-600"
      >
        Test Answer Submitted
      </button>
      <button 
        @click="testScoreUpdated" 
        class="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600"
      >
        Test Score Updated
      </button>
      <button 
        @click="testMediaPlay" 
        class="px-4 py-2 bg-indigo-500 text-white rounded hover:bg-indigo-600"
      >
        Test Media Play
      </button>
      <button 
        @click="testMediaDesync" 
        class="px-4 py-2 bg-orange-500 text-white rounded hover:bg-orange-600"
      >
        Test Media Desync
      </button>
      <button 
        @click="testFunnel" 
        class="px-4 py-2 bg-pink-500 text-white rounded hover:bg-pink-600"
      >
        Test Funnel
      </button>
    </div>
    <div v-if="lastEvent" class="mt-4 p-3 bg-gray-200 rounded">
      <h4 class="font-medium">Last Event:</h4>
      <pre class="text-sm">{{ JSON.stringify(lastEvent, null, 2) }}</pre>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { 
  trackRoomCreated, 
  trackPlayerJoined, 
  trackRoundStarted, 
  trackAnswerSubmitted, 
  trackScoreUpdated, 
  trackMediaPlay, 
  trackMediaDesync 
} from '@/utils/analytics';
import { trackFunnelCreation, trackFunnelGame, trackFunnelResults } from '@/utils/funnel';

const lastEvent = ref<any>(null);

function testRoomCreated() {
  const event = {
    room_id: 'test-room-123',
    room_code: 'ABC123',
    locale: 'ru',
    host_name: 'Test Host',
    team_name: 'Test Team',
  };
  trackRoomCreated(event);
  lastEvent.value = { event: 'room_created', properties: event };
}

function testPlayerJoined() {
  const event = {
    room_id: 'test-room-123',
    room_code: 'ABC123',
    player_name: 'Test Player',
    role: 'player',
    team_name: 'Test Team',
    team_id: 'team-123',
  };
  trackPlayerJoined(event);
  lastEvent.value = { event: 'player_joined', properties: event };
}

function testRoundStarted() {
  const event = {
    room_id: 'test-room-123',
    room_code: 'ABC123',
    round_id: 'round-123',
    match_id: 'match-123',
    round_type: 'BLITZ',
    duration_ms: 30000,
    question_id: 'question-123',
  };
  trackRoundStarted(event);
  lastEvent.value = { event: 'round_started', properties: event };
}

function testAnswerSubmitted() {
  const event = {
    room_id: 'test-room-123',
    room_code: 'ABC123',
    round_id: 'round-123',
    match_id: 'match-123',
    team_id: 'team-123',
    team_name: 'Test Team',
    round_type: 'BLITZ',
    correct: true,
    score_delta: 10,
    elapsed_ms: 5000,
  };
  trackAnswerSubmitted(event);
  lastEvent.value = { event: 'answer_submitted', properties: event };
}

function testScoreUpdated() {
  const event = {
    room_id: 'test-room-123',
    room_code: 'ABC123',
    team_id: 'team-123',
    team_name: 'Test Team',
    score_delta: 10,
    new_score: 20,
    reason: 'answer_correct',
  };
  trackScoreUpdated(event);
  lastEvent.value = { event: 'score_updated', properties: event };
}

function testMediaPlay() {
  const event = {
    room_id: 'test-room-123',
    room_code: 'ABC123',
    clip_id: 'clip-123',
    media_type: 'audio',
    duration_ms: 30000,
    synchronized: true,
    server_time_ms: Date.now() + 1000,
  };
  trackMediaPlay(event);
  lastEvent.value = { event: 'media_play', properties: event };
}

function testMediaDesync() {
  const event = {
    room_id: 'test-room-123',
    room_code: 'ABC123',
    clip_id: 'clip-123',
    media_type: 'audio',
    drift_ms: 150,
    sync_latency_ms: 200,
  };
  trackMediaDesync(event);
  lastEvent.value = { event: 'media_desync', properties: event };
}

function testFunnel() {
  // Test all funnel steps
  trackFunnelCreation({
    room_id: 'test-room-123',
    room_code: 'ABC123',
    locale: 'ru',
    host_name: 'Test Host',
  });
  
  setTimeout(() => {
    trackFunnelGame({
      room_id: 'test-room-123',
      room_code: 'ABC123',
      round_id: 'round-123',
      round_type: 'BLITZ',
    });
  }, 1000);
  
  setTimeout(() => {
    trackFunnelResults({
      room_id: 'test-room-123',
      room_code: 'ABC123',
      round_id: 'round-123',
      round_type: 'BLITZ',
      teams_count: 2,
      finished: true,
    });
  }, 2000);
  
  lastEvent.value = { event: 'funnel_test', properties: { message: 'Funnel test started - check console for events' } };
}
</script>

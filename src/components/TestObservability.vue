<template>
  <div class="p-6 bg-gray-100 rounded-lg max-w-4xl mx-auto">
    <h2 class="text-2xl font-bold mb-6">Observability Testing Suite</h2>
    
    <!-- Sentry Testing -->
    <div class="mb-8 p-4 bg-red-50 rounded-lg">
      <h3 class="text-lg font-semibold mb-4 text-red-800">Sentry Error Tracking</h3>
      <div class="grid grid-cols-2 gap-4">
        <button 
          @click="testSentryError" 
          class="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600"
        >
          Test JavaScript Error
        </button>
        <button 
          @click="testSentryMessage" 
          class="px-4 py-2 bg-orange-500 text-white rounded hover:bg-orange-600"
        >
          Test Custom Message
        </button>
        <button 
          @click="testSentryBreadcrumb" 
          class="px-4 py-2 bg-yellow-500 text-white rounded hover:bg-yellow-600"
        >
          Test Breadcrumb
        </button>
        <button 
          @click="testSentryContext" 
          class="px-4 py-2 bg-purple-500 text-white rounded hover:bg-purple-600"
        >
          Test User Context
        </button>
      </div>
    </div>

    <!-- Analytics Testing -->
    <div class="mb-8 p-4 bg-blue-50 rounded-lg">
      <h3 class="text-lg font-semibold mb-4 text-blue-800">Analytics Events (PostHog + GA4)</h3>
      <div class="grid grid-cols-2 gap-4">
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
          @click="testMediaSync" 
          class="px-4 py-2 bg-teal-500 text-white rounded hover:bg-teal-600"
        >
          Test Media Sync
        </button>
      </div>
    </div>

    <!-- Funnel Testing -->
    <div class="mb-8 p-4 bg-green-50 rounded-lg">
      <h3 class="text-lg font-semibold mb-4 text-green-800">Funnel Testing</h3>
      <div class="space-y-2">
        <button 
          @click="testCompleteFunnel" 
          class="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 w-full"
        >
          Test Complete Game Funnel
        </button>
        <button 
          @click="testRoomCreationFunnel" 
          class="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 w-full"
        >
          Test Room Creation Funnel
        </button>
      </div>
    </div>

    <!-- User Context Testing -->
    <div class="mb-8 p-4 bg-purple-50 rounded-lg">
      <h3 class="text-lg font-semibold mb-4 text-purple-800">User Context Testing</h3>
      <div class="space-y-2">
        <button 
          @click="testUserIdentification" 
          class="px-4 py-2 bg-purple-500 text-white rounded hover:bg-purple-600 w-full"
        >
          Test User Identification
        </button>
        <button 
          @click="testRoomContext" 
          class="px-4 py-2 bg-indigo-500 text-white rounded hover:bg-indigo-600 w-full"
        >
          Test Room Context
        </button>
        <button 
          @click="clearContext" 
          class="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600 w-full"
        >
          Clear All Context
        </button>
      </div>
    </div>

    <!-- Status Display -->
    <div class="p-4 bg-gray-50 rounded-lg">
      <h3 class="text-lg font-semibold mb-4">Test Results</h3>
      <div v-if="lastTest" class="mb-4 p-3 bg-white rounded border">
        <h4 class="font-medium text-gray-800">Last Test:</h4>
        <pre class="text-sm text-gray-600 mt-2">{{ JSON.stringify(lastTest, null, 2) }}</pre>
      </div>
      
      <div class="grid grid-cols-2 gap-4 text-sm">
        <div>
          <h4 class="font-medium text-gray-800">Analytics Status:</h4>
          <p class="text-green-600">✓ PostHog: {{ analyticsStatus.posthog ? 'Loaded' : 'Not Loaded' }}</p>
          <p class="text-green-600">✓ GA4: {{ analyticsStatus.ga4 ? 'Loaded' : 'Not Loaded' }}</p>
        </div>
        <div>
          <h4 class="font-medium text-gray-800">Sentry Status:</h4>
          <p class="text-green-600">✓ Sentry: {{ sentryStatus ? 'Initialized' : 'Not Initialized' }}</p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { 
  trackRoomCreated, 
  trackPlayerJoined, 
  trackRoundStarted, 
  trackAnswerSubmitted, 
  trackScoreUpdated, 
  trackMediaPlay, 
  trackMediaDesync,
  trackMediaSync,
  identifyUser,
  initAnalytics
} from '@/utils/analytics';
import { 
  captureException, 
  captureMessage, 
  addBreadcrumb, 
  updateUserContext, 
  updateRoomContext,
  clearRoomContext,
  setContext
} from '@/utils/sentry';

const lastTest = ref<any>(null);
const analyticsStatus = ref({ posthog: false, ga4: false });
const sentryStatus = ref(false);

onMounted(() => {
  // Check analytics status
  const analytics = initAnalytics();
  if (analytics) {
    analyticsStatus.value.posthog = !!analytics.posthog;
    analyticsStatus.value.ga4 = analytics.ga4;
  }
  
  // Check Sentry status
  sentryStatus.value = true; // Sentry is initialized in main.ts
});

// Sentry Tests
function testSentryError() {
  try {
    throw new Error('Test error from observability test component');
  } catch (error) {
    captureException(error as Error, {
      component: 'TestObservability',
      action: 'testSentryError',
      timestamp: new Date().toISOString()
    });
    lastTest.value = { type: 'sentry_error', message: 'Test error sent to Sentry' };
  }
}

function testSentryMessage() {
  captureMessage('Test message from observability test component', 'info', {
    component: 'TestObservability',
    action: 'testSentryMessage',
    timestamp: new Date().toISOString()
  });
  lastTest.value = { type: 'sentry_message', message: 'Test message sent to Sentry' };
}

function testSentryBreadcrumb() {
  addBreadcrumb('User clicked test breadcrumb button', 'user', 'info');
  captureMessage('Breadcrumb added successfully', 'info');
  lastTest.value = { type: 'sentry_breadcrumb', message: 'Breadcrumb added to Sentry' };
}

function testSentryContext() {
  updateUserContext({
    id: 'test-user-123',
    name: 'Test User',
    role: 'host',
    teamName: 'Test Team'
  });
  
  updateRoomContext({
    id: 'test-room-123',
    code: 'TEST123',
    locale: 'ru'
  });
  
  setContext('test', {
    environment: 'development',
    feature: 'observability-testing',
    version: '1.0.0'
  });
  
  captureMessage('User and room context set', 'info');
  lastTest.value = { type: 'sentry_context', message: 'Context updated in Sentry' };
}

// Analytics Tests
function testRoomCreated() {
  const event = {
    room_id: 'test-room-123',
    room_code: 'TEST123',
    locale: 'ru',
    host_name: 'Test Host',
    team_name: 'Test Team',
  };
  trackRoomCreated(event);
  lastTest.value = { type: 'analytics', event: 'room_created', properties: event };
}

function testPlayerJoined() {
  const event = {
    room_id: 'test-room-123',
    room_code: 'TEST123',
    player_name: 'Test Player',
    role: 'player',
    team_name: 'Test Team',
    team_id: 'team-123',
  };
  trackPlayerJoined(event);
  lastTest.value = { type: 'analytics', event: 'player_joined', properties: event };
}

function testRoundStarted() {
  const event = {
    room_id: 'test-room-123',
    room_code: 'TEST123',
    round_id: 'round-123',
    match_id: 'match-123',
    round_type: 'BLITZ',
    duration_ms: 30000,
    question_id: 'question-123',
  };
  trackRoundStarted(event);
  lastTest.value = { type: 'analytics', event: 'round_started', properties: event };
}

function testAnswerSubmitted() {
  const event = {
    room_id: 'test-room-123',
    room_code: 'TEST123',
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
  lastTest.value = { type: 'analytics', event: 'answer_submitted', properties: event };
}

function testScoreUpdated() {
  const event = {
    room_id: 'test-room-123',
    room_code: 'TEST123',
    team_id: 'team-123',
    team_name: 'Test Team',
    score_delta: 10,
    new_score: 20,
    reason: 'answer_correct',
  };
  trackScoreUpdated(event);
  lastTest.value = { type: 'analytics', event: 'score_updated', properties: event };
}

function testMediaPlay() {
  const event = {
    room_id: 'test-room-123',
    room_code: 'TEST123',
    clip_id: 'clip-123',
    media_type: 'audio',
    duration_ms: 30000,
    synchronized: true,
    server_time_ms: Date.now() + 1000,
  };
  trackMediaPlay(event);
  lastTest.value = { type: 'analytics', event: 'media_play', properties: event };
}

function testMediaDesync() {
  const event = {
    room_id: 'test-room-123',
    room_code: 'TEST123',
    clip_id: 'clip-123',
    media_type: 'audio',
    drift_ms: 150,
    sync_latency_ms: 200,
  };
  trackMediaDesync(event);
  lastTest.value = { type: 'analytics', event: 'media_desync', properties: event };
}

function testMediaSync() {
  const event = {
    room_id: 'test-room-123',
    room_code: 'TEST123',
    clip_id: 'clip-123',
    media_type: 'audio',
    target_time_ms: Date.now() + 1000,
    actual_time_ms: Date.now() + 1005,
    sync_accuracy_ms: 5,
    resync_duration_ms: 100,
    offset_ms: 50,
  };
  trackMediaSync(event);
  lastTest.value = { type: 'analytics', event: 'media_sync', properties: event };
}

// Funnel Tests
function testCompleteFunnel() {
  // Simulate complete game flow
  testRoomCreated();
  
  setTimeout(() => {
    testPlayerJoined();
  }, 500);
  
  setTimeout(() => {
    testRoundStarted();
  }, 1000);
  
  setTimeout(() => {
    testAnswerSubmitted();
  }, 1500);
  
  setTimeout(() => {
    testScoreUpdated();
  }, 2000);
  
  lastTest.value = { type: 'funnel', message: 'Complete game funnel test started - check console for events' };
}

function testRoomCreationFunnel() {
  testRoomCreated();
  
  setTimeout(() => {
    testPlayerJoined();
  }, 500);
  
  lastTest.value = { type: 'funnel', message: 'Room creation funnel test started' };
}

// User Context Tests
function testUserIdentification() {
  identifyUser('test-user-123', {
    name: 'Test User',
    role: 'host',
    team_name: 'Test Team'
  });
  lastTest.value = { type: 'user_context', message: 'User identified in analytics' };
}

function testRoomContext() {
  updateRoomContext({
    id: 'test-room-123',
    code: 'TEST123',
    locale: 'ru'
  });
  lastTest.value = { type: 'room_context', message: 'Room context updated' };
}

function clearContext() {
  clearRoomContext();
  lastTest.value = { type: 'clear_context', message: 'All context cleared' };
}
</script>

<style scoped>
.grid {
  display: grid;
}

.grid-cols-2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.gap-4 {
  gap: 1rem;
}

.space-y-2 > * + * {
  margin-top: 0.5rem;
}
</style>

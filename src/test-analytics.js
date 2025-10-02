// Simple test to verify analytics are working
// This file can be run in the browser console to test analytics

import { initAnalytics, trackRoomCreated } from './utils/analytics.js';

// Test analytics initialization
console.log('Testing analytics initialization...');
const analytics = initAnalytics();

if (analytics) {
  console.log('✅ Analytics initialized successfully');
  
  // Test room created event
  console.log('Testing room_created event...');
  trackRoomCreated({
    room_id: 'test-room-123',
    room_code: 'ABC123',
    locale: 'ru',
    host_name: 'Test Host',
    team_name: 'Test Team',
  });
  
  console.log('✅ Analytics test completed - check PostHog dashboard for events');
} else {
  console.log('❌ Analytics not initialized - check VITE_POSTHOG_KEY environment variable');
}

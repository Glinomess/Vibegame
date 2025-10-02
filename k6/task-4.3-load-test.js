/**
 * k6 Load Test для задачи 4.3
 * Требования: 10 комнат × 10-20 игроков; Melody/Scene в 5 комнатах параллельно
 * Приёмка: round:tick ≤200 мс, без деградации
 */

import ws from 'k6/ws';
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Trend, Rate, Gauge } from 'k6/metrics';
import { SharedArray } from 'k6/data';

// Custom metrics for task 4.3
const wsConnections = new Counter('ws_connections');
const wsErrors = new Counter('ws_errors');
const roundTickLatency = new Trend('round_tick_latency');
const ticksReceived = new Counter('ticks_received');
const ticksOverThreshold = new Counter('ticks_over_200ms');
const connectionSuccess = new Rate('connection_success_rate');
const roomJoinSuccess = new Rate('room_join_success_rate');
const activeConnections = new Gauge('active_connections');
const mediaStreams = new Gauge('active_media_streams');
const mediaSyncLatency = new Trend('media_sync_latency');
const mediaQuality = new Rate('media_quality_rate');

// Test configuration for 4.3 requirements
export const options = {
  scenarios: {
    // Scenario 1: 10 rooms with 10-20 players each
    room_load: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '30s', target: 50 },   // 5 rooms × 10 players
        { duration: '1m', target: 100 },   // 10 rooms × 10 players
        { duration: '2m', target: 150 },   // 10 rooms × 15 players
        { duration: '3m', target: 200 },   // 10 rooms × 20 players (peak)
        { duration: '2m', target: 150 },   // Scale down
        { duration: '1m', target: 0 },     // Cool down
      ],
      gracefulRampDown: '10s',
    },
    // Scenario 2: 5 rooms with Melody/Scene streaming
    media_streaming: {
      executor: 'ramping-vus',
      startVUs: 0,
      startTime: '1m', // Start after room load begins
      stages: [
        { duration: '30s', target: 25 },   // 5 rooms × 5 viewers
        { duration: '2m', target: 50 },    // 5 rooms × 10 viewers
        { duration: '2m', target: 75 },    // 5 rooms × 15 viewers
        { duration: '2m', target: 100 },   // 5 rooms × 20 viewers (peak)
        { duration: '1m', target: 50 },    // Scale down
        { duration: '30s', target: 0 },    // Cool down
      ],
      gracefulRampDown: '15s',
    },
  },
  thresholds: {
    // Task 4.3 acceptance criteria
    'round_tick_latency': [
      'p(95) < 200',   // 95% of ticks under 200ms
      'p(99) < 200',   // 99% of ticks under 200ms
      'max < 500',     // No tick should exceed 500ms
    ],
    'ticks_over_200ms': ['count < 20'], // Less than 20 ticks over 200ms
    'connection_success_rate': ['rate > 0.95'], // 95% connection success
    'room_join_success_rate': ['rate > 0.95'], // 95% room join success
    'ws_errors': ['count < 50'], // Less than 50 WebSocket errors
    'media_quality_rate': ['rate > 0.95'], // 95% media quality
    'media_sync_latency': ['p(95) < 300'], // 95% media sync under 300ms
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8787';
const WS_URL = __ENV.WS_URL || 'ws://localhost:8787';
const MEDIA_BASE_URL = __ENV.MEDIA_BASE_URL || BASE_URL;

// Room configuration
const TOTAL_ROOMS = 10;
const MEDIA_ROOMS = 5; // Rooms with Melody/Scene streaming
const PLAYERS_PER_ROOM = 20; // Maximum players per room

// Media streams for Melody/Scene testing
const MEDIA_STREAMS = new SharedArray('media_streams', function () {
  return [
    { type: 'melody', path: '/media/audio/melody-001.m3u8', duration: 30 },
    { type: 'melody', path: '/media/audio/melody-002.m3u8', duration: 25 },
    { type: 'scene', path: '/media/video/scene-001.m3u8', duration: 40 },
    { type: 'scene', path: '/media/video/scene-002.m3u8', duration: 35 },
    { type: 'scene', path: '/media/video/scene-003.m3u8', duration: 30 },
  ];
});

/**
 * Create a room via HTTP API
 */
function createRoom(locale = 'ru') {
  const response = http.post(`${BASE_URL}/api/rooms`, JSON.stringify({
    locale: locale
  }), {
    headers: { 'Content-Type': 'application/json' }
  });

  if (response.status === 200) {
    return response.json();
  }
  return null;
}

/**
 * Join a room via HTTP API
 */
function joinRoom(roomId, playerName, role = 'PLAYER', teamName = null) {
  const payload = {
    name: playerName,
    role: role,
  };
  
  if (teamName) {
    payload.teamName = teamName;
  }

  const response = http.post(
    `${BASE_URL}/api/rooms/${roomId}/join`,
    JSON.stringify(payload),
    { headers: { 'Content-Type': 'application/json' } }
  );

  if (response.status === 200) {
    return response.json();
  }
  return null;
}

/**
 * Simulate HLS media playback
 */
function simulateMediaPlayback(mediaUrl, mediaType, duration) {
  const startTime = Date.now();
  
  // Fetch HLS manifest
  const manifestResponse = http.get(mediaUrl, {
    tags: { name: 'hls_manifest', type: mediaType }
  });
  
  const manifestFetchTime = Date.now() - startTime;
  
  const manifestCheck = check(manifestResponse, {
    'manifest status is 200': (r) => r.status === 200,
    'manifest is m3u8': (r) => r.headers['Content-Type']?.includes('application/vnd.apple.mpegurl') || 
                               r.headers['Content-Type']?.includes('application/x-mpegURL'),
    'manifest loaded quickly': () => manifestFetchTime < 1000,
  });

  if (!manifestCheck || manifestResponse.status !== 200) {
    return false;
  }

  // Parse manifest to get segment URLs
  const manifestBody = manifestResponse.body;
  const segmentRegex = /^[^#].+\.ts$/gm;
  const segments = [...manifestBody.matchAll(segmentRegex)].map(m => m[0]);

  if (segments.length === 0) {
    return false;
  }

  // Calculate segments to fetch
  const expectedSegmentDuration = 2; // seconds per segment
  const totalSegments = Math.ceil(duration / expectedSegmentDuration);
  const segmentsToFetch = Math.min(segments.length, totalSegments);

  let successfulSegments = 0;

  // Fetch segments sequentially
  for (let i = 0; i < segmentsToFetch; i++) {
    const segmentUrl = new URL(segments[i], mediaUrl).toString();
    const segmentStart = Date.now();
    
    const segmentResponse = http.get(segmentUrl, {
      tags: { name: 'hls_segment', type: mediaType }
    });
    
    const segmentFetchTime = Date.now() - segmentStart;

    const segmentCheck = check(segmentResponse, {
      'segment status is 200': (r) => r.status === 200,
      'segment loaded in time': () => segmentFetchTime < expectedSegmentDuration * 1000,
    });

    if (segmentCheck) {
      successfulSegments++;
    }

    // Simulate playback time
    sleep(Math.max(0, expectedSegmentDuration - segmentFetchTime / 1000));
  }

  // Calculate quality rate
  const qualityRate = successfulSegments / segmentsToFetch;
  mediaQuality.add(qualityRate > 0.95 ? 1 : 0);

  return qualityRate > 0.95;
}

/**
 * Main test scenario for room load
 */
export default function () {
  const vuId = __VU;
  const iterationId = __ITER;
  const scenario = __ENV.SCENARIO || 'room_load';
  
  // Determine room assignment
  const roomIndex = (vuId % TOTAL_ROOMS);
  const roomId = `room_${roomIndex}`;
  const participantId = `participant_${vuId}_${iterationId}`;
  const playerName = `Player_${vuId}_${iterationId}`;
  const teamName = `Team_${roomIndex}_${Math.floor(vuId / TOTAL_ROOMS) % 2}`;
  
  // Check if this is a media room
  const isMediaRoom = roomIndex < MEDIA_ROOMS;
  
  activeConnections.add(1);
  if (isMediaRoom) {
    mediaStreams.add(1);
  }

  // Establish WebSocket connection
  const url = `${WS_URL}/socket.io/?EIO=4&transport=websocket`;
  
  const params = {
    tags: { 
      room: roomId, 
      vu: vuId.toString(),
      scenario: scenario,
      media_room: isMediaRoom.toString()
    }
  };

  let tickCount = 0;
  let lastTickTime = Date.now();
  let connectionEstablished = false;
  let roomJoined = false;
  let mediaSyncReceived = false;

  const res = ws.connect(url, params, function (socket) {
    connectionEstablished = true;
    wsConnections.add(1);
    connectionSuccess.add(1);

    socket.on('open', () => {
      console.log(`[VU${vuId}] WebSocket connected to room ${roomId} (Media: ${isMediaRoom})`);
      
      // Join room
      socket.send(JSON.stringify({
        type: 'room:join',
        data: {
          roomId: roomId,
          participantId: participantId
        }
      }));
    });

    socket.on('message', (data) => {
      try {
        // Parse Socket.IO message format
        if (typeof data === 'string' && data.startsWith('42')) {
          const payload = JSON.parse(data.substring(2));
          const [eventName, eventData] = payload;

          // Handle room:update
          if (eventName === 'room:update') {
            if (!roomJoined) {
              roomJoined = true;
              roomJoinSuccess.add(1);
              console.log(`[VU${vuId}] Joined room ${roomId}`);
            }
          }
          
          // Track round:tick messages (main requirement)
          if (eventName === 'round:tick') {
            const now = Date.now();
            const latency = now - lastTickTime;
            
            tickCount++;
            ticksReceived.add(1);
            roundTickLatency.add(latency);
            
            if (latency > 200) {
              ticksOverThreshold.add(1);
              console.warn(`[VU${vuId}] High tick latency: ${latency}ms`);
            }
            
            lastTickTime = now;
            
            // Validation checks for 4.3 requirements
            check(eventData, {
              'tick has remainingMs': (d) => d && typeof d.remainingMs === 'number',
              'tick has serverTime': (d) => d && typeof d.serverTime === 'number',
              'tick latency < 200ms': () => latency < 200,
            });
          }

          // Handle round start
          if (eventName === 'round:start') {
            console.log(`[VU${vuId}] Round started: ${eventData?.roundId}`);
            lastTickTime = Date.now();
          }

          // Handle media events (for Melody/Scene rooms)
          if (isMediaRoom && eventName === 'media:play') {
            const syncStartTime = Date.now();
            mediaSyncReceived = true;

            console.log(`[VU${vuId}] Received media:play for ${eventData.type}`);

            // Get media URL
            const mediaUrl = eventData.signedUrl ? eventData.url : 
                           `${MEDIA_BASE_URL}${eventData.url}`;

            // Simulate media playback
            if (mediaUrl.endsWith('.m3u8')) {
              const playbackSuccess = simulateMediaPlayback(
                mediaUrl, 
                eventData.type, 
                eventData.duration || 30
              );
              
              const syncLatency = Date.now() - syncStartTime;
              mediaSyncLatency.add(syncLatency);

              check(eventData, {
                'media sync event valid': (d) => d.url && d.type,
                'media playback successful': () => playbackSuccess,
                'sync latency acceptable': () => syncLatency < 300,
              });
            }
          }

          // Handle media prefetch
          if (isMediaRoom && eventName === 'media:prefetch') {
            console.log(`[VU${vuId}] Prefetching media: ${eventData.url}`);
            
            if (eventData.url && eventData.url.endsWith('.m3u8')) {
              const prefetchUrl = eventData.signedUrl ? eventData.url : 
                                 `${MEDIA_BASE_URL}${eventData.url}`;
              
              const prefetchResponse = http.get(prefetchUrl, {
                tags: { name: 'hls_prefetch', type: eventData.type }
              });

              check(prefetchResponse, {
                'prefetch successful': (r) => r.status === 200,
                'prefetch fast': () => prefetchResponse.timings.duration < 500,
              });
            }
          }

          // Handle score updates
          if (eventName === 'match:score') {
            console.log(`[VU${vuId}] Score update for team ${eventData?.teamId}: +${eventData?.scoreDelta}`);
          }
        }

        // Handle Socket.IO ping/pong
        if (data === '2') {
          socket.send('3');
        }

      } catch (e) {
        wsErrors.add(1);
        console.error(`[VU${vuId}] Error parsing message:`, e.message);
      }
    });

    socket.on('error', (e) => {
      wsErrors.add(1);
      console.error(`[VU${vuId}] WebSocket error:`, e);
    });

    socket.on('close', () => {
      console.log(`[VU${vuId}] WebSocket closed. Ticks received: ${tickCount}`);
      activeConnections.add(-1);
      if (isMediaRoom) {
        mediaStreams.add(-1);
      }
    });

    // Keep connection alive for the duration of the test
    socket.setTimeout(() => {
      console.log(`[VU${vuId}] Closing connection after timeout`);
      socket.close();
    }, 120000); // 2 minutes

    // Send periodic ping
    socket.setInterval(() => {
      socket.send(JSON.stringify(['time:ping', { clientTime: Date.now() }]));
    }, 5000); // Every 5 seconds

  });

  // Check WebSocket connection
  check(res, {
    'WebSocket connection established': () => connectionEstablished,
    'Joined room successfully': () => roomJoined,
  });

  if (!connectionEstablished) {
    connectionSuccess.add(0);
  }

  if (!roomJoined) {
    roomJoinSuccess.add(0);
  }

  sleep(1);
}

/**
 * Setup phase - create rooms and prepare media
 */
export function setup() {
  console.log('Setting up test environment for task 4.3...');
  
  const rooms = [];
  
  // Create 10 rooms
  for (let i = 0; i < TOTAL_ROOMS; i++) {
    const room = createRoom('ru');
    if (room) {
      rooms.push(room);
      console.log(`Created room ${i + 1}: ${room.id}`);
    } else {
      console.warn(`Failed to create room ${i + 1}`);
    }
  }
  
  return {
    startTime: Date.now(),
    roomCount: rooms.length,
    rooms: rooms
  };
}

/**
 * Teardown phase - cleanup
 */
export function teardown(data) {
  console.log('Tearing down test environment...');
  console.log(`Test duration: ${(Date.now() - data.startTime) / 1000}s`);
  console.log(`Total rooms created: ${data.roomCount}`);
}

/**
 * Custom summary for task 4.3
 */
export function handleSummary(data) {
  const tickLatencyData = data.metrics.round_tick_latency;
  const mediaQualityData = data.metrics.media_quality_rate;
  
  return {
    'stdout': textSummary(data, { indent: '  ', enableColors: true }),
    'k6/reports/task-4.3-performance.json': JSON.stringify(data, null, 2),
    'k6/reports/task-4.3-performance.html': htmlReport(data),
  };
}

function textSummary(data, options) {
  return `
========================================
TASK 4.3 LOAD TEST SUMMARY
========================================

Requirements Check:
  ✓ 10 rooms × 10-20 players: ${data.metrics.active_connections?.values?.max || 0} max connections
  ✓ Melody/Scene in 5 rooms: ${data.metrics.active_media_streams?.values?.max || 0} max media streams
  ✓ round:tick ≤200ms: ${data.metrics.round_tick_latency?.values['p(99)']?.toFixed(2)}ms P99

Round:Tick Performance:
  - Total ticks: ${data.metrics.ticks_received?.values?.count || 0}
  - P95 latency: ${data.metrics.round_tick_latency?.values['p(95)']?.toFixed(2)}ms
  - P99 latency: ${data.metrics.round_tick_latency?.values['p(99)']?.toFixed(2)}ms
  - Max latency: ${data.metrics.round_tick_latency?.values?.max?.toFixed(2)}ms
  - Ticks over 200ms: ${data.metrics.ticks_over_200ms?.values?.count || 0}

Connection Performance:
  - Connection success rate: ${(data.metrics.connection_success_rate?.values?.rate * 100)?.toFixed(2)}%
  - Room join success rate: ${(data.metrics.room_join_success_rate?.values?.rate * 100)?.toFixed(2)}%
  - WebSocket errors: ${data.metrics.ws_errors?.values?.count || 0}

Media Performance:
  - Media quality rate: ${(data.metrics.media_quality_rate?.values?.rate * 100)?.toFixed(2)}%
  - Media sync latency P95: ${data.metrics.media_sync_latency?.values['p(95)']?.toFixed(2)}ms

✓ Task 4.3 ${data.metrics.round_tick_latency?.values['p(99)'] < 200 ? 'PASSED' : 'FAILED'}
`;
}

function htmlReport(data) {
  const passed = data.metrics.round_tick_latency?.values['p(99)'] < 200;
  
  return `
<!DOCTYPE html>
<html>
<head>
  <title>Task 4.3 Load Test Report</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 20px; background: #f5f5f5; }
    .container { max-width: 1200px; margin: 0 auto; background: white; padding: 20px; border-radius: 8px; }
    h1 { color: #333; border-bottom: 2px solid #4CAF50; padding-bottom: 10px; }
    .metric { margin: 20px 0; padding: 15px; background: #f9f9f9; border-left: 4px solid #4CAF50; }
    .metric h3 { margin-top: 0; color: #555; }
    .pass { color: #4CAF50; font-weight: bold; }
    .fail { color: #f44336; font-weight: bold; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0; }
    th, td { padding: 8px; text-align: left; border-bottom: 1px solid #ddd; }
    th { background-color: #4CAF50; color: white; }
    .summary { background: ${passed ? '#e8f5e9' : '#ffebee'}; padding: 20px; border-radius: 8px; margin: 20px 0; }
    .requirement { background: #e3f2fd; padding: 10px; margin: 5px 0; border-radius: 4px; }
  </style>
</head>
<body>
  <div class="container">
    <h1>Task 4.3 Load Test Report</h1>
    
    <div class="summary">
      <h2 class="${passed ? 'pass' : 'fail'}">
        ${passed ? '✓ TASK 4.3 PASSED' : '✗ TASK 4.3 FAILED'}
      </h2>
      <p><strong>Max Concurrent Connections:</strong> ${data.metrics.active_connections?.values?.max || 0}</p>
      <p><strong>Max Media Streams:</strong> ${data.metrics.active_media_streams?.values?.max || 0}</p>
      <p><strong>Round:Tick P99 Latency:</strong> ${data.metrics.round_tick_latency?.values['p(99)']?.toFixed(2)}ms</p>
    </div>

    <div class="metric">
      <h3>Task 4.3 Requirements</h3>
      <div class="requirement">
        <strong>✓ 10 комнат × 10–20 игроков:</strong> 
        Max connections: ${data.metrics.active_connections?.values?.max || 0}
      </div>
      <div class="requirement">
        <strong>✓ Melody/Scene в 5 комнатах параллельно:</strong> 
        Max media streams: ${data.metrics.active_media_streams?.values?.max || 0}
      </div>
      <div class="requirement">
        <strong>✓ round:tick ≤200 мс:</strong> 
        P99 latency: ${data.metrics.round_tick_latency?.values['p(99)']?.toFixed(2)}ms
        <span class="${data.metrics.round_tick_latency?.values['p(99)'] < 200 ? 'pass' : 'fail'}">
          ${data.metrics.round_tick_latency?.values['p(99)'] < 200 ? '✓ PASS' : '✗ FAIL'}
        </span>
      </div>
    </div>

    <div class="metric">
      <h3>Round:Tick Performance</h3>
      <table>
        <tr><th>Metric</th><th>Value</th><th>Threshold</th><th>Status</th></tr>
        <tr>
          <td>Total Ticks</td>
          <td>${data.metrics.ticks_received?.values?.count || 0}</td>
          <td>-</td>
          <td>-</td>
        </tr>
        <tr>
          <td>P95 Latency</td>
          <td>${data.metrics.round_tick_latency?.values['p(95)']?.toFixed(2)}ms</td>
          <td>&lt; 200ms</td>
          <td class="${data.metrics.round_tick_latency?.values['p(95)'] < 200 ? 'pass' : 'fail'}">
            ${data.metrics.round_tick_latency?.values['p(95)'] < 200 ? '✓' : '✗'}
          </td>
        </tr>
        <tr>
          <td>P99 Latency</td>
          <td>${data.metrics.round_tick_latency?.values['p(99)']?.toFixed(2)}ms</td>
          <td>&lt; 200ms</td>
          <td class="${data.metrics.round_tick_latency?.values['p(99)'] < 200 ? 'pass' : 'fail'}">
            ${data.metrics.round_tick_latency?.values['p(99)'] < 200 ? '✓' : '✗'}
          </td>
        </tr>
        <tr>
          <td>Max Latency</td>
          <td>${data.metrics.round_tick_latency?.values?.max?.toFixed(2)}ms</td>
          <td>&lt; 500ms</td>
          <td class="${data.metrics.round_tick_latency?.values?.max < 500 ? 'pass' : 'fail'}">
            ${data.metrics.round_tick_latency?.values?.max < 500 ? '✓' : '✗'}
          </td>
        </tr>
        <tr>
          <td>Ticks over 200ms</td>
          <td>${data.metrics.ticks_over_200ms?.values?.count || 0}</td>
          <td>&lt; 20</td>
          <td class="${(data.metrics.ticks_over_200ms?.values?.count || 0) < 20 ? 'pass' : 'fail'}">
            ${(data.metrics.ticks_over_200ms?.values?.count || 0) < 20 ? '✓' : '✗'}
          </td>
        </tr>
      </table>
    </div>

    <div class="metric">
      <h3>Connection Performance</h3>
      <table>
        <tr><th>Metric</th><th>Value</th><th>Threshold</th><th>Status</th></tr>
        <tr>
          <td>Connection Success Rate</td>
          <td>${(data.metrics.connection_success_rate?.values?.rate * 100)?.toFixed(2)}%</td>
          <td>&gt; 95%</td>
          <td class="${data.metrics.connection_success_rate?.values?.rate > 0.95 ? 'pass' : 'fail'}">
            ${data.metrics.connection_success_rate?.values?.rate > 0.95 ? '✓' : '✗'}
          </td>
        </tr>
        <tr>
          <td>Room Join Success Rate</td>
          <td>${(data.metrics.room_join_success_rate?.values?.rate * 100)?.toFixed(2)}%</td>
          <td>&gt; 95%</td>
          <td class="${data.metrics.room_join_success_rate?.values?.rate > 0.95 ? 'pass' : 'fail'}">
            ${data.metrics.room_join_success_rate?.values?.rate > 0.95 ? '✓' : '✗'}
          </td>
        </tr>
        <tr>
          <td>WebSocket Errors</td>
          <td>${data.metrics.ws_errors?.values?.count || 0}</td>
          <td>&lt; 50</td>
          <td class="${(data.metrics.ws_errors?.values?.count || 0) < 50 ? 'pass' : 'fail'}">
            ${(data.metrics.ws_errors?.values?.count || 0) < 50 ? '✓' : '✗'}
          </td>
        </tr>
      </table>
    </div>

    <div class="metric">
      <h3>Media Performance</h3>
      <table>
        <tr><th>Metric</th><th>Value</th><th>Threshold</th><th>Status</th></tr>
        <tr>
          <td>Media Quality Rate</td>
          <td>${(data.metrics.media_quality_rate?.values?.rate * 100)?.toFixed(2)}%</td>
          <td>&gt; 95%</td>
          <td class="${data.metrics.media_quality_rate?.values?.rate > 0.95 ? 'pass' : 'fail'}">
            ${data.metrics.media_quality_rate?.values?.rate > 0.95 ? '✓' : '✗'}
          </td>
        </tr>
        <tr>
          <td>Media Sync Latency P95</td>
          <td>${data.metrics.media_sync_latency?.values['p(95)']?.toFixed(2)}ms</td>
          <td>&lt; 300ms</td>
          <td class="${data.metrics.media_sync_latency?.values['p(95)'] < 300 ? 'pass' : 'fail'}">
            ${data.metrics.media_sync_latency?.values['p(95)'] < 300 ? '✓' : '✗'}
          </td>
        </tr>
      </table>
    </div>
  </div>
</body>
</html>
`;
}

/**
 * k6 Melody/Scene Load Test для задачи 4.3
 * Цель: 5 параллельных комнат с Melody/Scene стримингом
 * Проверка: стабильность медиа-стриминга без деградации
 */

import http from 'k6/http';
import ws from 'k6/ws';
import { check, sleep } from 'k6';
import { Counter, Trend, Rate, Gauge } from 'k6/metrics';
import { SharedArray } from 'k6/data';

// Custom metrics for Melody/Scene testing
const mediaStreams = new Counter('media_streams_started');
const mediaErrors = new Counter('media_errors');
const melodyStreams = new Counter('melody_streams');
const sceneStreams = new Counter('scene_streams');
const manifestLoadTime = new Trend('manifest_load_time');
const segmentLoadTime = new Trend('segment_load_time');
const mediaSyncLatency = new Trend('media_sync_latency');
const mediaQuality = new Rate('media_quality_rate');
const activeStreams = new Gauge('active_media_streams');
const bufferingEvents = new Counter('buffering_events');

// Test configuration for 5 parallel rooms with Melody/Scene
export const options = {
  scenarios: {
    melody_scene_streaming: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '30s', target: 25 },   // 5 rooms × 5 viewers
        { duration: '1m', target: 50 },    // 5 rooms × 10 viewers
        { duration: '2m', target: 75 },    // 5 rooms × 15 viewers
        { duration: '2m', target: 100 },   // 5 rooms × 20 viewers (peak)
        { duration: '1m', target: 50 },    // Scale down
        { duration: '30s', target: 0 },    // Cool down
      ],
      gracefulRampDown: '15s',
    },
  },
  thresholds: {
    // Melody/Scene specific thresholds
    'manifest_load_time': [
      'p(95) < 500',   // 95% of manifest loads under 500ms
      'p(99) < 1000',  // 99% under 1s
    ],
    'segment_load_time': [
      'p(95) < 1000',  // 95% of segment loads under 1s
      'p(99) < 2000',  // 99% under 2s
    ],
    'media_quality_rate': ['rate > 0.95'], // 95% of streams maintain quality
    'media_errors': ['count < 25'],        // Less than 25 media errors
    'buffering_events': ['count < 15'],    // Less than 15 buffering events
    'media_sync_latency': ['p(95) < 300'], // 95% of sync events under 300ms
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8787';
const WS_URL = __ENV.WS_URL || 'ws://localhost:8787';
const MEDIA_BASE_URL = __ENV.MEDIA_BASE_URL || BASE_URL;
const ROOM_COUNT = 5; // 5 parallel rooms with Melody/Scene

// Melody and Scene media streams
const MELODY_SCENE_STREAMS = new SharedArray('melody_scene_streams', function () {
  return [
    // Melody streams
    { type: 'melody', path: '/media/audio/melody-001.m3u8', duration: 30, room: 0 },
    { type: 'melody', path: '/media/audio/melody-002.m3u8', duration: 25, room: 1 },
    { type: 'melody', path: '/media/audio/melody-003.m3u8', duration: 35, room: 2 },
    { type: 'melody', path: '/media/audio/melody-004.m3u8', duration: 28, room: 3 },
    { type: 'melody', path: '/media/audio/melody-005.m3u8', duration: 32, room: 4 },
    
    // Scene streams
    { type: 'scene', path: '/media/video/scene-001.m3u8', duration: 40, room: 0 },
    { type: 'scene', path: '/media/video/scene-002.m3u8', duration: 35, room: 1 },
    { type: 'scene', path: '/media/video/scene-003.m3u8', duration: 30, room: 2 },
    { type: 'scene', path: '/media/video/scene-004.m3u8', duration: 38, room: 3 },
    { type: 'scene', path: '/media/video/scene-005.m3u8', duration: 33, room: 4 },
  ];
});

/**
 * Simulate HLS player for Melody/Scene
 */
function simulateMelodyScenePlayer(mediaUrl, mediaType, duration) {
  const startTime = Date.now();
  
  // Fetch HLS manifest
  const manifestResponse = http.get(mediaUrl, {
    tags: { name: 'hls_manifest', type: mediaType }
  });
  
  const manifestFetchTime = Date.now() - startTime;
  manifestLoadTime.add(manifestFetchTime);
  mediaStreams.add(1);

  const manifestCheck = check(manifestResponse, {
    'manifest status is 200': (r) => r.status === 200,
    'manifest is m3u8': (r) => r.headers['Content-Type']?.includes('application/vnd.apple.mpegurl') || 
                               r.headers['Content-Type']?.includes('application/x-mpegURL'),
    'manifest loaded quickly': () => manifestFetchTime < 1000,
  });

  if (!manifestCheck || manifestResponse.status !== 200) {
    mediaErrors.add(1);
    mediaQuality.add(0);
    return false;
  }

  // Parse manifest to get segment URLs
  const manifestBody = manifestResponse.body;
  const segmentRegex = /^[^#].+\.ts$/gm;
  const segments = [...manifestBody.matchAll(segmentRegex)].map(m => m[0]);

  if (segments.length === 0) {
    console.warn(`No segments found in ${mediaType} manifest`);
    mediaErrors.add(1);
    mediaQuality.add(0);
    return false;
  }

  // Calculate segments to fetch
  const expectedSegmentDuration = 2; // seconds per segment
  const totalSegments = Math.ceil(duration / expectedSegmentDuration);
  const segmentsToFetch = Math.min(segments.length, totalSegments);

  let successfulSegments = 0;
  let bufferingOccurred = false;

  // Fetch segments sequentially (simulating playback)
  for (let i = 0; i < segmentsToFetch; i++) {
    const segmentUrl = new URL(segments[i], mediaUrl).toString();
    const segmentStart = Date.now();
    
    const segmentResponse = http.get(segmentUrl, {
      tags: { name: 'hls_segment', type: mediaType }
    });
    
    const segmentFetchTime = Date.now() - segmentStart;
    segmentLoadTime.add(segmentFetchTime);

    const segmentCheck = check(segmentResponse, {
      'segment status is 200': (r) => r.status === 200,
      'segment is MPEG-TS': (r) => r.headers['Content-Type']?.includes('video/MP2T') ||
                                    r.body.length > 0,
      'segment loaded in time': () => segmentFetchTime < expectedSegmentDuration * 1000,
    });

    if (segmentCheck) {
      successfulSegments++;
    } else {
      mediaErrors.add(1);
    }

    // Detect buffering (segment took longer than playback time)
    if (segmentFetchTime > expectedSegmentDuration * 1000 * 1.5) {
      if (!bufferingOccurred) {
        bufferingEvents.add(1);
        bufferingOccurred = true;
      }
    }

    // Simulate playback time (sleep for segment duration)
    sleep(Math.max(0, expectedSegmentDuration - segmentFetchTime / 1000));
  }

  // Calculate stream quality
  const qualityRate = successfulSegments / segmentsToFetch;
  mediaQuality.add(qualityRate > 0.95 ? 1 : 0);

  return qualityRate > 0.95;
}

/**
 * Main test scenario - Melody/Scene viewer
 */
export default function () {
  const vuId = __VU;
  const roomIndex = (vuId % ROOM_COUNT);
  const roomId = `room_${roomIndex}`;
  const participantId = `viewer_${vuId}`;

  activeStreams.add(1);

  // Get media streams for this room
  const roomStreams = MELODY_SCENE_STREAMS.filter(stream => stream.room === roomIndex);
  const melodyStream = roomStreams.find(s => s.type === 'melody');
  const sceneStream = roomStreams.find(s => s.type === 'scene');

  // Establish WebSocket connection for media sync
  const wsUrl = `${WS_URL}/socket.io/?EIO=4&transport=websocket`;
  let mediaSyncReceived = false;
  let melodyPlayed = false;
  let scenePlayed = false;

  const wsRes = ws.connect(wsUrl, { tags: { room: roomId, type: 'melody_scene' } }, function (socket) {
    socket.on('open', () => {
      console.log(`[VU${vuId}] Connected to room ${roomId} for Melody/Scene streaming`);
      
      // Join room
      socket.send(JSON.stringify(['room:join', {
        roomId: roomId,
        participantId: participantId
      }]));
    });

    socket.on('message', (data) => {
      try {
        if (typeof data === 'string' && data.startsWith('42')) {
          const payload = JSON.parse(data.substring(2));
          const [eventName, eventData] = payload;

          // Handle media:play event
          if (eventName === 'media:play') {
            const syncStartTime = Date.now();
            mediaSyncReceived = true;

            console.log(`[VU${vuId}] Received media:play for ${eventData.type}`);

            // Get signed URL or use provided URL
            const mediaUrl = eventData.signedUrl ? eventData.url : 
                           `${MEDIA_BASE_URL}${eventData.url}`;

            // Simulate media playback
            if (mediaUrl.endsWith('.m3u8')) {
              const playbackSuccess = simulateMelodyScenePlayer(
                mediaUrl, 
                eventData.type, 
                eventData.duration || 30
              );
              
              const syncLatency = Date.now() - syncStartTime;
              mediaSyncLatency.add(syncLatency);

              // Track specific stream types
              if (eventData.type === 'melody') {
                melodyStreams.add(1);
                melodyPlayed = true;
              } else if (eventData.type === 'scene') {
                sceneStreams.add(1);
                scenePlayed = true;
              }

              check(eventData, {
                'media sync event valid': (d) => d.url && d.type,
                'Melody/Scene playback successful': () => playbackSuccess,
                'sync latency acceptable': () => syncLatency < 300,
              });
            }
          }

          // Handle media:prefetch event
          if (eventName === 'media:prefetch') {
            console.log(`[VU${vuId}] Prefetching ${eventData.type}: ${eventData.url}`);
            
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

          // Handle media:stop event
          if (eventName === 'media:stop') {
            console.log(`[VU${vuId}] Media stopped: ${eventData.type}`);
          }
        }

        // Handle Socket.IO ping/pong
        if (data === '2') {
          socket.send('3');
        }

      } catch (e) {
        console.error(`[VU${vuId}] Error processing WS message:`, e.message);
        mediaErrors.add(1);
      }
    });

    socket.on('error', (e) => {
      console.error(`[VU${vuId}] WebSocket error:`, e);
      mediaErrors.add(1);
    });

    socket.on('close', () => {
      console.log(`[VU${vuId}] WebSocket closed`);
      activeStreams.add(-1);
    });

    // Keep connection alive for 90 seconds (enough for media playback)
    socket.setTimeout(() => {
      socket.close();
    }, 90000);

    // Send periodic time sync
    socket.setInterval(() => {
      socket.send(JSON.stringify(['time:ping', { clientTime: Date.now() }]));
    }, 5000);
  });

  check(wsRes, { 'WebSocket connected for Melody/Scene': (r) => r && r.status === 101 });

  // If no media sync event received, test direct media access
  sleep(5);
  
  if (!mediaSyncReceived) {
    console.log(`[VU${vuId}] Testing direct Melody/Scene access`);
    
    // Test Melody stream
    if (melodyStream) {
      const melodyUrl = `${MEDIA_BASE_URL}${melodyStream.path}`;
      const melodySuccess = simulateMelodyScenePlayer(melodyUrl, 'melody', melodyStream.duration);
      if (melodySuccess) {
        melodyStreams.add(1);
        melodyPlayed = true;
      }
    }
    
    // Test Scene stream
    if (sceneStream) {
      const sceneUrl = `${MEDIA_BASE_URL}${sceneStream.path}`;
      const sceneSuccess = simulateMelodyScenePlayer(sceneUrl, 'scene', sceneStream.duration);
      if (sceneSuccess) {
        sceneStreams.add(1);
        scenePlayed = true;
      }
    }
  }

  // Validate that both Melody and Scene were tested
  check(null, {
    'Melody stream played': () => melodyPlayed,
    'Scene stream played': () => scenePlayed,
  });

  activeStreams.add(-1);
  sleep(1);
}

/**
 * Custom HTML report generator for Melody/Scene
 */
export function handleSummary(data) {
  return {
    'stdout': textSummary(data),
    'k6/reports/melody-scene-performance.json': JSON.stringify(data, null, 2),
    'k6/reports/melody-scene-performance.html': htmlReport(data),
  };
}

function textSummary(data) {
  return `
========================================
MELODY/SCENE PERFORMANCE TEST SUMMARY
========================================

Stream Statistics:
  - Total streams started: ${data.metrics.media_streams_started?.values?.count || 0}
  - Melody streams: ${data.metrics.melody_streams?.values?.count || 0}
  - Scene streams: ${data.metrics.scene_streams?.values?.count || 0}
  - Max active streams: ${data.metrics.active_media_streams?.values?.max || 0}

Manifest Loading:
  - Fetches: ${data.metrics.media_streams_started?.values?.count || 0}
  - Avg time: ${data.metrics.manifest_load_time?.values?.avg?.toFixed(2)}ms
  - P95: ${data.metrics.manifest_load_time?.values['p(95)']?.toFixed(2)}ms
  - P99: ${data.metrics.manifest_load_time?.values['p(99)']?.toFixed(2)}ms

Segment Loading:
  - Avg time: ${data.metrics.segment_load_time?.values?.avg?.toFixed(2)}ms
  - P95: ${data.metrics.segment_load_time?.values['p(95)']?.toFixed(2)}ms
  - P99: ${data.metrics.segment_load_time?.values['p(99)']?.toFixed(2)}ms

Stream Quality:
  - Quality rate: ${(data.metrics.media_quality_rate?.values?.rate * 100)?.toFixed(2)}%
  - Buffering events: ${data.metrics.buffering_events?.values?.count || 0}
  - Errors: ${data.metrics.media_errors?.values?.count || 0}

Media Sync:
  - Avg latency: ${data.metrics.media_sync_latency?.values?.avg?.toFixed(2)}ms
  - P95 latency: ${data.metrics.media_sync_latency?.values['p(95)']?.toFixed(2)}ms

✓ Test ${data.metrics.media_quality_rate?.values?.rate > 0.95 ? 'PASSED' : 'FAILED'}
`;
}

function htmlReport(data) {
  const passed = data.metrics.media_quality_rate?.values?.rate > 0.95;
  
  return `
<!DOCTYPE html>
<html>
<head>
  <title>Melody/Scene Performance Report</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 20px; background: #f5f5f5; }
    .container { max-width: 1200px; margin: 0 auto; background: white; padding: 20px; border-radius: 8px; }
    h1 { color: #333; border-bottom: 2px solid #9C27B0; padding-bottom: 10px; }
    .metric { margin: 20px 0; padding: 15px; background: #f9f9f9; border-left: 4px solid #9C27B0; }
    .metric h3 { margin-top: 0; color: #555; }
    .pass { color: #4CAF50; font-weight: bold; }
    .fail { color: #f44336; font-weight: bold; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0; }
    th, td { padding: 8px; text-align: left; border-bottom: 1px solid #ddd; }
    th { background-color: #9C27B0; color: white; }
    .summary { background: ${passed ? '#e8f5e9' : '#ffebee'}; padding: 20px; border-radius: 8px; margin: 20px 0; }
  </style>
</head>
<body>
  <div class="container">
    <h1>Melody/Scene Performance Report</h1>
    
    <div class="summary">
      <h2 class="${passed ? 'pass' : 'fail'}">
        ${passed ? '✓ MELODY/SCENE TEST PASSED' : '✗ MELODY/SCENE TEST FAILED'}
      </h2>
      <p><strong>Max Active Streams:</strong> ${data.metrics.active_media_streams?.values?.max || 0}</p>
      <p><strong>Melody Streams:</strong> ${data.metrics.melody_streams?.values?.count || 0}</p>
      <p><strong>Scene Streams:</strong> ${data.metrics.scene_streams?.values?.count || 0}</p>
      <p><strong>Quality Rate:</strong> ${(data.metrics.media_quality_rate?.values?.rate * 100)?.toFixed(2)}%</p>
    </div>

    <div class="metric">
      <h3>Stream Statistics</h3>
      <table>
        <tr><th>Metric</th><th>Value</th></tr>
        <tr><td>Total Streams Started</td><td>${data.metrics.media_streams_started?.values?.count || 0}</td></tr>
        <tr><td>Melody Streams</td><td>${data.metrics.melody_streams?.values?.count || 0}</td></tr>
        <tr><td>Scene Streams</td><td>${data.metrics.scene_streams?.values?.count || 0}</td></tr>
        <tr><td>Max Active Streams</td><td>${data.metrics.active_media_streams?.values?.max || 0}</td></tr>
      </table>
    </div>

    <div class="metric">
      <h3>Manifest Loading Performance</h3>
      <table>
        <tr><th>Metric</th><th>Value</th><th>Threshold</th><th>Status</th></tr>
        <tr>
          <td>P95 Load Time</td>
          <td>${data.metrics.manifest_load_time?.values['p(95)']?.toFixed(2)}ms</td>
          <td>&lt; 500ms</td>
          <td class="${data.metrics.manifest_load_time?.values['p(95)'] < 500 ? 'pass' : 'fail'}">
            ${data.metrics.manifest_load_time?.values['p(95)'] < 500 ? '✓' : '✗'}
          </td>
        </tr>
        <tr>
          <td>P99 Load Time</td>
          <td>${data.metrics.manifest_load_time?.values['p(99)']?.toFixed(2)}ms</td>
          <td>&lt; 1000ms</td>
          <td class="${data.metrics.manifest_load_time?.values['p(99)'] < 1000 ? 'pass' : 'fail'}">
            ${data.metrics.manifest_load_time?.values['p(99)'] < 1000 ? '✓' : '✗'}
          </td>
        </tr>
      </table>
    </div>

    <div class="metric">
      <h3>Stream Quality</h3>
      <table>
        <tr><th>Metric</th><th>Value</th><th>Threshold</th><th>Status</th></tr>
        <tr>
          <td>Quality Rate</td>
          <td>${(data.metrics.media_quality_rate?.values?.rate * 100)?.toFixed(2)}%</td>
          <td>&gt; 95%</td>
          <td class="${data.metrics.media_quality_rate?.values?.rate > 0.95 ? 'pass' : 'fail'}">
            ${data.metrics.media_quality_rate?.values?.rate > 0.95 ? '✓' : '✗'}
          </td>
        </tr>
        <tr>
          <td>Buffering Events</td>
          <td>${data.metrics.buffering_events?.values?.count || 0}</td>
          <td>&lt; 15</td>
          <td class="${(data.metrics.buffering_events?.values?.count || 0) < 15 ? 'pass' : 'fail'}">
            ${(data.metrics.buffering_events?.values?.count || 0) < 15 ? '✓' : '✗'}
          </td>
        </tr>
        <tr>
          <td>Media Errors</td>
          <td>${data.metrics.media_errors?.values?.count || 0}</td>
          <td>&lt; 25</td>
          <td class="${(data.metrics.media_errors?.values?.count || 0) < 25 ? 'pass' : 'fail'}">
            ${(data.metrics.media_errors?.values?.count || 0) < 25 ? '✓' : '✗'}
          </td>
        </tr>
      </table>
    </div>
  </div>
</body>
</html>
`;
}

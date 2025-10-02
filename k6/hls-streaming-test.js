/**
 * k6 HLS Streaming Load Test
 * Цель: 5 одновременных комнат с HLS потоками
 * Проверка: стабильность медиа-стриминга без деградации
 */

import http from 'k6/http';
import ws from 'k6/ws';
import { check, sleep } from 'k6';
import { Counter, Trend, Rate, Gauge } from 'k6/metrics';
import { SharedArray } from 'k6/data';

// Custom metrics
const hlsManifestFetches = new Counter('hls_manifest_fetches');
const hlsSegmentFetches = new Counter('hls_segment_fetches');
const hlsErrors = new Counter('hls_errors');
const manifestLoadTime = new Trend('hls_manifest_load_time');
const segmentLoadTime = new Trend('hls_segment_load_time');
const bufferingEvents = new Counter('hls_buffering_events');
const streamQuality = new Rate('hls_stream_quality_rate');
const activeStreams = new Gauge('active_hls_streams');
const mediaSyncLatency = new Trend('media_sync_latency');

// Test configuration
export const options = {
  scenarios: {
    hls_streaming: {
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
    // HLS performance thresholds
    'hls_manifest_load_time': [
      'p(95) < 500',   // 95% of manifest loads under 500ms
      'p(99) < 1000',  // 99% under 1s
    ],
    'hls_segment_load_time': [
      'p(95) < 1000',  // 95% of segment loads under 1s
      'p(99) < 2000',  // 99% under 2s
    ],
    // Stream quality
    'hls_stream_quality_rate': ['rate > 0.95'], // 95% of streams maintain quality
    'hls_errors': ['count < 50'],                // Less than 50 HLS errors
    'hls_buffering_events': ['count < 25'],      // Less than 25 buffering events
    // Media sync
    'media_sync_latency': ['p(95) < 300'],       // 95% of sync events under 300ms
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8787';
const WS_URL = __ENV.WS_URL || 'ws://localhost:8787';
const MEDIA_BASE_URL = __ENV.MEDIA_BASE_URL || BASE_URL;
const ROOM_COUNT = 5; // 5 concurrent rooms with HLS

// Sample HLS media files (these should exist in your media infrastructure)
const HLS_STREAMS = new SharedArray('hls_streams', function () {
  return [
    { type: 'video', path: '/media/video/scene-001.m3u8', duration: 30 },
    { type: 'audio', path: '/media/audio/melody-001.m3u8', duration: 20 },
  ];
});

/**
 * Simulate HLS player behavior
 */
function simulateHLSPlayer(manifestUrl, duration) {
  const startTime = Date.now();
  
  // Fetch HLS manifest
  const manifestResponse = http.get(manifestUrl, {
    tags: { name: 'hls_manifest' }
  });
  
  const manifestFetchTime = Date.now() - startTime;
  manifestLoadTime.add(manifestFetchTime);
  hlsManifestFetches.add(1);

  const manifestCheck = check(manifestResponse, {
    'manifest status is 200': (r) => r.status === 200,
    'manifest is m3u8': (r) => r.headers['Content-Type']?.includes('application/vnd.apple.mpegurl') || 
                               r.headers['Content-Type']?.includes('application/x-mpegURL'),
    'manifest loaded quickly': () => manifestFetchTime < 1000,
  });

  if (!manifestCheck || manifestResponse.status !== 200) {
    hlsErrors.add(1);
    streamQuality.add(0);
    return false;
  }

  // Parse manifest to get segment URLs
  const manifestBody = manifestResponse.body;
  const segmentRegex = /^[^#].+\.ts$/gm;
  const segments = [...manifestBody.matchAll(segmentRegex)].map(m => m[0]);

  if (segments.length === 0) {
    console.warn('No segments found in manifest');
    hlsErrors.add(1);
    streamQuality.add(0);
    return false;
  }

  // Calculate expected segment duration and count
  const expectedSegmentDuration = 2; // seconds per segment (typical)
  const totalSegments = Math.ceil(duration / expectedSegmentDuration);
  const segmentsToFetch = Math.min(segments.length, totalSegments);

  let successfulSegments = 0;
  let bufferingOccurred = false;

  // Fetch segments sequentially (simulating playback)
  for (let i = 0; i < segmentsToFetch; i++) {
    const segmentUrl = new URL(segments[i], manifestUrl).toString();
    const segmentStart = Date.now();
    
    const segmentResponse = http.get(segmentUrl, {
      tags: { name: 'hls_segment' }
    });
    
    const segmentFetchTime = Date.now() - segmentStart;
    segmentLoadTime.add(segmentFetchTime);
    hlsSegmentFetches.add(1);

    const segmentCheck = check(segmentResponse, {
      'segment status is 200': (r) => r.status === 200,
      'segment is MPEG-TS': (r) => r.headers['Content-Type']?.includes('video/MP2T') ||
                                    r.body.length > 0,
      'segment loaded in time': () => segmentFetchTime < expectedSegmentDuration * 1000,
    });

    if (segmentCheck) {
      successfulSegments++;
    } else {
      hlsErrors.add(1);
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
  streamQuality.add(qualityRate > 0.95 ? 1 : 0);

  return qualityRate > 0.95;
}

/**
 * Main test scenario - HLS viewer
 */
export default function () {
  const vuId = __VU;
  const roomIndex = (vuId % ROOM_COUNT);
  const roomId = `room_${roomIndex}`;
  const participantId = `viewer_${vuId}`;

  activeStreams.add(1);

  // Establish WebSocket connection for media sync
  const wsUrl = `${WS_URL}/socket.io/?EIO=4&transport=websocket`;
  let mediaSyncReceived = false;

  const wsRes = ws.connect(wsUrl, { tags: { room: roomId } }, function (socket) {
    socket.on('open', () => {
      console.log(`[VU${vuId}] Connected to room ${roomId} for HLS streaming`);
      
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

            console.log(`[VU${vuId}] Received media:play event for ${eventData.type}`);

            // Get signed URL or use provided URL
            const mediaUrl = eventData.signedUrl ? eventData.url : 
                           `${MEDIA_BASE_URL}${eventData.url}`;

            // Simulate HLS playback
            if (mediaUrl.endsWith('.m3u8')) {
              const streamSuccess = simulateHLSPlayer(mediaUrl, eventData.duration || 30);
              
              const syncLatency = Date.now() - syncStartTime;
              mediaSyncLatency.add(syncLatency);

              check(eventData, {
                'media sync event valid': (d) => d.url && d.type,
                'HLS stream successful': () => streamSuccess,
                'sync latency acceptable': () => syncLatency < 300,
              });
            }
          }

          // Handle media:prefetch event
          if (eventName === 'media:prefetch') {
            console.log(`[VU${vuId}] Prefetching media: ${eventData.url}`);
            
            // Prefetch manifest only
            if (eventData.url && eventData.url.endsWith('.m3u8')) {
              const prefetchStart = Date.now();
              const manifestUrl = eventData.signedUrl ? eventData.url : 
                                  `${MEDIA_BASE_URL}${eventData.url}`;
              
              const prefetchResponse = http.get(manifestUrl, {
                tags: { name: 'hls_prefetch' }
              });

              check(prefetchResponse, {
                'prefetch successful': (r) => r.status === 200,
                'prefetch fast': () => (Date.now() - prefetchStart) < 500,
              });
            }
          }

          // Handle media:stop event
          if (eventName === 'media:stop') {
            console.log(`[VU${vuId}] Media stopped`);
          }
        }

        // Handle Socket.IO ping/pong
        if (data === '2') {
          socket.send('3');
        }

      } catch (e) {
        console.error(`[VU${vuId}] Error processing WS message:`, e.message);
      }
    });

    socket.on('error', (e) => {
      console.error(`[VU${vuId}] WebSocket error:`, e);
    });

    socket.on('close', () => {
      console.log(`[VU${vuId}] WebSocket closed`);
      activeStreams.add(-1);
    });

    // Keep connection alive for 90 seconds (enough for HLS playback)
    socket.setTimeout(() => {
      socket.close();
    }, 90000);

    // Send periodic time sync
    socket.setInterval(() => {
      socket.send(JSON.stringify(['time:ping', { clientTime: Date.now() }]));
    }, 5000);
  });

  check(wsRes, { 'WebSocket connected for HLS': (r) => r && r.status === 101 });

  // If no media sync event received, test direct HLS access
  sleep(5);
  
  if (!mediaSyncReceived) {
    console.log(`[VU${vuId}] Testing direct HLS access`);
    const testStream = HLS_STREAMS[roomIndex % HLS_STREAMS.length];
    const testUrl = `${MEDIA_BASE_URL}${testStream.path}`;
    simulateHLSPlayer(testUrl, testStream.duration);
  }

  activeStreams.add(-1);
  sleep(1);
}

/**
 * Custom HTML report generator
 */
export function handleSummary(data) {
  return {
    'stdout': textSummary(data),
    'k6/reports/hls-performance.json': JSON.stringify(data, null, 2),
    'k6/reports/hls-performance.html': htmlReport(data),
  };
}

function textSummary(data) {
  return `
========================================
HLS STREAMING PERFORMANCE TEST SUMMARY
========================================

Manifest Loading:
  - Fetches: ${data.metrics.hls_manifest_fetches?.values?.count || 0}
  - Avg time: ${data.metrics.hls_manifest_load_time?.values?.avg?.toFixed(2)}ms
  - P95: ${data.metrics.hls_manifest_load_time?.values['p(95)']?.toFixed(2)}ms
  - P99: ${data.metrics.hls_manifest_load_time?.values['p(99)']?.toFixed(2)}ms

Segment Loading:
  - Fetches: ${data.metrics.hls_segment_fetches?.values?.count || 0}
  - Avg time: ${data.metrics.hls_segment_load_time?.values?.avg?.toFixed(2)}ms
  - P95: ${data.metrics.hls_segment_load_time?.values['p(95)']?.toFixed(2)}ms
  - P99: ${data.metrics.hls_segment_load_time?.values['p(99)']?.toFixed(2)}ms

Stream Quality:
  - Quality rate: ${(data.metrics.hls_stream_quality_rate?.values?.rate * 100)?.toFixed(2)}%
  - Buffering events: ${data.metrics.hls_buffering_events?.values?.count || 0}
  - Errors: ${data.metrics.hls_errors?.values?.count || 0}

Media Sync:
  - Avg latency: ${data.metrics.media_sync_latency?.values?.avg?.toFixed(2)}ms
  - P95 latency: ${data.metrics.media_sync_latency?.values['p(95)']?.toFixed(2)}ms

Max Active Streams: ${data.metrics.active_hls_streams?.values?.max || 0}

✓ Test ${data.metrics.hls_stream_quality_rate?.values?.rate > 0.95 ? 'PASSED' : 'FAILED'}
`;
}

function htmlReport(data) {
  const passed = data.metrics.hls_stream_quality_rate?.values?.rate > 0.95;
  
  return `
<!DOCTYPE html>
<html>
<head>
  <title>HLS Streaming Performance Report</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 20px; background: #f5f5f5; }
    .container { max-width: 1200px; margin: 0 auto; background: white; padding: 20px; border-radius: 8px; }
    h1 { color: #333; border-bottom: 2px solid #2196F3; padding-bottom: 10px; }
    .metric { margin: 20px 0; padding: 15px; background: #f9f9f9; border-left: 4px solid #2196F3; }
    .metric h3 { margin-top: 0; color: #555; }
    .pass { color: #4CAF50; font-weight: bold; }
    .fail { color: #f44336; font-weight: bold; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0; }
    th, td { padding: 8px; text-align: left; border-bottom: 1px solid #ddd; }
    th { background-color: #2196F3; color: white; }
    .summary { background: ${passed ? '#e8f5e9' : '#ffebee'}; padding: 20px; border-radius: 8px; margin: 20px 0; }
  </style>
</head>
<body>
  <div class="container">
    <h1>HLS Streaming Performance Report</h1>
    
    <div class="summary">
      <h2 class="${passed ? 'pass' : 'fail'}">
        ${passed ? '✓ TEST PASSED' : '✗ TEST FAILED'}
      </h2>
      <p>Max Concurrent Streams: <strong>${data.metrics.active_hls_streams?.values?.max || 0}</strong></p>
      <p>Stream Quality Rate: <strong>${(data.metrics.hls_stream_quality_rate?.values?.rate * 100)?.toFixed(2)}%</strong></p>
    </div>

    <div class="metric">
      <h3>Manifest Loading Performance</h3>
      <table>
        <tr><th>Metric</th><th>Value</th><th>Threshold</th><th>Status</th></tr>
        <tr>
          <td>Total Fetches</td>
          <td>${data.metrics.hls_manifest_fetches?.values?.count || 0}</td>
          <td>-</td>
          <td>-</td>
        </tr>
        <tr>
          <td>Average Load Time</td>
          <td>${data.metrics.hls_manifest_load_time?.values?.avg?.toFixed(2)}ms</td>
          <td>-</td>
          <td>-</td>
        </tr>
        <tr>
          <td>P95 Load Time</td>
          <td>${data.metrics.hls_manifest_load_time?.values['p(95)']?.toFixed(2)}ms</td>
          <td>&lt; 500ms</td>
          <td class="${data.metrics.hls_manifest_load_time?.values['p(95)'] < 500 ? 'pass' : 'fail'}">
            ${data.metrics.hls_manifest_load_time?.values['p(95)'] < 500 ? '✓' : '✗'}
          </td>
        </tr>
      </table>
    </div>

    <div class="metric">
      <h3>Segment Loading Performance</h3>
      <table>
        <tr><th>Metric</th><th>Value</th><th>Threshold</th><th>Status</th></tr>
        <tr>
          <td>Total Fetches</td>
          <td>${data.metrics.hls_segment_fetches?.values?.count || 0}</td>
          <td>-</td>
          <td>-</td>
        </tr>
        <tr>
          <td>Average Load Time</td>
          <td>${data.metrics.hls_segment_load_time?.values?.avg?.toFixed(2)}ms</td>
          <td>-</td>
          <td>-</td>
        </tr>
        <tr>
          <td>P95 Load Time</td>
          <td>${data.metrics.hls_segment_load_time?.values['p(95)']?.toFixed(2)}ms</td>
          <td>&lt; 1000ms</td>
          <td class="${data.metrics.hls_segment_load_time?.values['p(95)'] < 1000 ? 'pass' : 'fail'}">
            ${data.metrics.hls_segment_load_time?.values['p(95)'] < 1000 ? '✓' : '✗'}
          </td>
        </tr>
      </table>
    </div>

    <div class="metric">
      <h3>Stream Quality</h3>
      <table>
        <tr><th>Metric</th><th>Value</th></tr>
        <tr><td>Buffering Events</td><td>${data.metrics.hls_buffering_events?.values?.count || 0}</td></tr>
        <tr><td>Total Errors</td><td>${data.metrics.hls_errors?.values?.count || 0}</td></tr>
        <tr><td>Quality Rate</td><td>${(data.metrics.hls_stream_quality_rate?.values?.rate * 100)?.toFixed(2)}%</td></tr>
      </table>
    </div>
  </div>
</body>
</html>
`;
}

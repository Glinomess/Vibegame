/**
 * k6 Stress Test для round:tick
 * Цель: Проверить стабильность round:tick без лагов >200мс
 * Симулирует активные игровые раунды с постоянным потоком тиков
 */

import ws from 'k6/ws';
import { check, sleep } from 'k6';
import { Counter, Trend, Rate, Gauge } from 'k6/metrics';
import http from 'k6/http';

// Custom metrics
const tickLatency = new Trend('tick_latency', true);
const tickJitter = new Trend('tick_jitter', true);
const ticksReceived = new Counter('ticks_received');
const ticksMissed = new Counter('ticks_missed');
const ticksLate = new Counter('ticks_late_over_200ms');
const tickConsistency = new Rate('tick_consistency_rate');
const averageTickRate = new Gauge('average_tick_rate_per_sec');
const activeConnections = new Gauge('active_connections');

// Test configuration - focus on tick performance
export const options = {
  scenarios: {
    tick_stress: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '20s', target: 50 },   // Warm up
        { duration: '1m', target: 100 },   // Medium load
        { duration: '2m', target: 150 },   // High load
        { duration: '2m', target:200 },   // Peak load (10 rooms × 20 players)
        { duration: '1m', target: 100 },   // Scale down
        { duration: '30s', target: 0 },    // Cool down
      ],
      gracefulRampDown: '10s',
    },
  },
  thresholds: {
    // Tick latency thresholds
    'tick_latency': [
      'p(50) < 50',    // 50% of ticks under 50ms
      'p(95) < 150',   // 95% of ticks under 150ms
      'p(99) < 200',   // 99% of ticks under 200ms
      'max < 500',     // No tick should exceed 500ms
    ],
    // Tick jitter (variance between ticks)
    'tick_jitter': [
      'p(95) < 100',   // 95% of jitter under 100ms
    ],
    // Consistency
    'tick_consistency_rate': ['rate > 0.95'], // 95% of ticks arrive on time
    'ticks_late_over_200ms': ['count < 20'],   // Less than 20 late ticks
    'ticks_missed': ['count < 10'],            // Less than 10 missed ticks
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8787';
const WS_URL = __ENV.WS_URL || 'ws://localhost:8787';
const ROOM_COUNT = 10;
const EXPECTED_TICK_INTERVAL = 1000; // 1 second

/**
 * Simulate a player in an active round
 */
export default function () {
  const vuId = __VU;
  const roomIndex = (vuId % ROOM_COUNT);
  const roomId = `room_${roomIndex}`;
  const participantId = `participant_${vuId}`;
  
  let tickStats = {
    count: 0,
    lastTickTime: null,
    firstTickTime: null,
    latencies: [],
    jitters: [],
  };

  const url = `${WS_URL}/socket.io/?EIO=4&transport=websocket`;
  
  const res = ws.connect(url, { tags: { room: roomId } }, function (socket) {
    activeConnections.add(1);

    socket.on('open', () => {
      console.log(`[VU${vuId}] Connected to room ${roomId}`);
      
      // Join room
      socket.send(JSON.stringify(['room:join', {
        roomId: roomId,
        participantId: participantId
      }]));
    });

    socket.on('message', (data) => {
      const messageTime = Date.now();
      
      try {
        // Parse Socket.IO message format
        if (typeof data === 'string' && data.startsWith('42')) {
          const payload = JSON.parse(data.substring(2));
          const [eventName, eventData] = payload;

          // Process round:tick events
          if (eventName === 'round:tick') {
            ticksReceived.add(1);
            tickStats.count++;

            const serverTime = eventData.serverTime || messageTime;
            const remainingMs = eventData.remainingMs;

            // Calculate latency (difference between server time and receive time)
            const latency = Math.abs(messageTime - serverTime);
            tickLatency.add(latency);
            tickStats.latencies.push(latency);

            // Track tick arrival consistency
            if (tickStats.lastTickTime) {
              const timeSinceLastTick = messageTime - tickStats.lastTickTime;
              const jitter = Math.abs(timeSinceLastTick - EXPECTED_TICK_INTERVAL);
              
              tickJitter.add(jitter);
              tickStats.jitters.push(jitter);

              // Check if tick is consistent (within 200ms of expected)
              const isConsistent = latency < 200 && jitter < 200;
              tickConsistency.add(isConsistent ? 1 : 0);

              if (latency > 200) {
                ticksLate.add(1);
                console.warn(`[VU${vuId}] Late tick: ${latency}ms latency`);
              }

              // Check for missed ticks (gap > 1.5x expected interval)
              if (timeSinceLastTick > EXPECTED_TICK_INTERVAL * 1.5) {
                const missedCount = Math.floor(timeSinceLastTick / EXPECTED_TICK_INTERVAL) - 1;
                ticksMissed.add(missedCount);
                console.warn(`[VU${vuId}] Detected ${missedCount} missed tick(s)`);
              }
            } else {
              tickStats.firstTickTime = messageTime;
            }

            tickStats.lastTickTime = messageTime;

            // Validation checks
            check(eventData, {
              'tick has remainingMs': (d) => typeof d.remainingMs === 'number',
              'tick has serverTime': (d) => typeof d.serverTime === 'number',
              'tick has endAtMs': (d) => typeof d.endAtMs === 'number',
              'latency under 200ms': () => latency < 200,
              'remainingMs is positive': (d) => d.remainingMs >= 0,
            });
          }

          // Track round start
          if (eventName === 'round:start') {
            console.log(`[VU${vuId}] Round started in room ${roomId}`);
            tickStats = {
              count: 0,
              lastTickTime: null,
              firstTickTime: null,
              latencies: [],
              jitters: [],
            };
          }

          // Track round end
          if (eventName === 'round:result') {
            const duration = (tickStats.lastTickTime - tickStats.firstTickTime) / 1000;
            const avgTickRate = tickStats.count / duration;
            averageTickRate.add(avgTickRate);
            
            console.log(`[VU${vuId}] Round ended. Stats:
              - Ticks received: ${tickStats.count}
              - Duration: ${duration.toFixed(2)}s
              - Avg tick rate: ${avgTickRate.toFixed(2)}/s
              - Avg latency: ${(tickStats.latencies.reduce((a, b) => a + b, 0) / tickStats.latencies.length).toFixed(2)}ms
              - Avg jitter: ${(tickStats.jitters.reduce((a, b) => a + b, 0) / tickStats.jitters.length).toFixed(2)}ms
            `);
          }
        }

        // Handle ping/pong
        if (data === '2') {
          socket.send('3'); // Respond with pong
        }

      } catch (e) {
        console.error(`[VU${vuId}] Error processing message:`, e.message);
      }
    });

    socket.on('error', (e) => {
      console.error(`[VU${vuId}] WebSocket error:`, e);
      activeConnections.add(-1);
    });

    socket.on('close', () => {
      console.log(`[VU${vuId}] Connection closed`);
      activeConnections.add(-1);
    });

    // Keep connection alive for 60 seconds
    socket.setTimeout(() => {
      socket.close();
    }, 60000);

    // Send periodic pings
    socket.setInterval(() => {
      socket.send(JSON.stringify(['time:ping', { clientTime: Date.now() }]));
    }, 5000);
  });

  check(res, { 'WebSocket connected': (r) => r && r.status === 101 });

  sleep(1);
}

/**
 * Custom summary with detailed tick analysis
 */
export function handleSummary(data) {
  const tickLatencyData = data.metrics.tick_latency;
  const tickJitterData = data.metrics.tick_jitter;
  
  return {
    'stdout': textSummary(data, { indent: '  ', enableColors: true }),
    'k6/reports/tick-performance.json': JSON.stringify(data, null, 2),
    'k6/reports/tick-performance.html': htmlReport(data),
  };
}

function textSummary(data, options) {
  return `
========================================
ROUND:TICK PERFORMANCE TEST SUMMARY
========================================

Tick Latency:
  - Avg: ${data.metrics.tick_latency?.values?.avg?.toFixed(2)}ms
  - Min: ${data.metrics.tick_latency?.values?.min?.toFixed(2)}ms
  - Max: ${data.metrics.tick_latency?.values?.max?.toFixed(2)}ms
  - P95: ${data.metrics.tick_latency?.values['p(95)']?.toFixed(2)}ms
  - P99: ${data.metrics.tick_latency?.values['p(99)']?.toFixed(2)}ms

Tick Jitter:
  - Avg: ${data.metrics.tick_jitter?.values?.avg?.toFixed(2)}ms
  - P95: ${data.metrics.tick_jitter?.values['p(95)']?.toFixed(2)}ms

Tick Consistency:
  - Total ticks: ${data.metrics.ticks_received?.values?.count || 0}
  - Missed ticks: ${data.metrics.ticks_missed?.values?.count || 0}
  - Late ticks (>200ms): ${data.metrics.ticks_late_over_200ms?.values?.count || 0}
  - Consistency rate: ${(data.metrics.tick_consistency_rate?.values?.rate * 100)?.toFixed(2)}%

Connections:
  - Max concurrent: ${data.metrics.active_connections?.values?.max || 0}

✓ Test ${data.metrics.tick_latency?.values['p(99)'] < 200 ? 'PASSED' : 'FAILED'}
`;
}

function htmlReport(data) {
  return `
<!DOCTYPE html>
<html>
<head>
  <title>Round:Tick Performance Report</title>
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
  </style>
</head>
<body>
  <div class="container">
    <h1>Round:Tick Performance Test Report</h1>
    
    <div class="metric">
      <h3>Tick Latency</h3>
      <table>
        <tr><th>Metric</th><th>Value</th><th>Threshold</th><th>Status</th></tr>
        <tr>
          <td>Average</td>
          <td>${data.metrics.tick_latency?.values?.avg?.toFixed(2)}ms</td>
          <td>-</td>
          <td>-</td>
        </tr>
        <tr>
          <td>P95</td>
          <td>${data.metrics.tick_latency?.values['p(95)']?.toFixed(2)}ms</td>
          <td>&lt; 150ms</td>
          <td class="${data.metrics.tick_latency?.values['p(95)'] < 150 ? 'pass' : 'fail'}">
            ${data.metrics.tick_latency?.values['p(95)'] < 150 ? '✓ PASS' : '✗ FAIL'}
          </td>
        </tr>
        <tr>
          <td>P99</td>
          <td>${data.metrics.tick_latency?.values['p(99)']?.toFixed(2)}ms</td>
          <td>&lt; 200ms</td>
          <td class="${data.metrics.tick_latency?.values['p(99)'] < 200 ? 'pass' : 'fail'}">
            ${data.metrics.tick_latency?.values['p(99)'] < 200 ? '✓ PASS' : '✗ FAIL'}
          </td>
        </tr>
        <tr>
          <td>Max</td>
          <td>${data.metrics.tick_latency?.values?.max?.toFixed(2)}ms</td>
          <td>&lt; 500ms</td>
          <td class="${data.metrics.tick_latency?.values?.max < 500 ? 'pass' : 'fail'}">
            ${data.metrics.tick_latency?.values?.max < 500 ? '✓ PASS' : '✗ FAIL'}
          </td>
        </tr>
      </table>
    </div>

    <div class="metric">
      <h3>Tick Consistency</h3>
      <table>
        <tr><th>Metric</th><th>Value</th></tr>
        <tr><td>Total Ticks Received</td><td>${data.metrics.ticks_received?.values?.count || 0}</td></tr>
        <tr><td>Missed Ticks</td><td>${data.metrics.ticks_missed?.values?.count || 0}</td></tr>
        <tr><td>Late Ticks (&gt;200ms)</td><td>${data.metrics.ticks_late_over_200ms?.values?.count || 0}</td></tr>
        <tr><td>Consistency Rate</td><td>${(data.metrics.tick_consistency_rate?.values?.rate * 100)?.toFixed(2)}%</td></tr>
      </table>
    </div>

    <div class="metric">
      <h3>Summary</h3>
      <p><strong>Test Status:</strong> 
        <span class="${data.metrics.tick_latency?.values['p(99)'] < 200 ? 'pass' : 'fail'}">
          ${data.metrics.tick_latency?.values['p(99)'] < 200 ? '✓ PASSED' : '✗ FAILED'}
        </span>
      </p>
      <p><strong>Max Concurrent Connections:</strong> ${data.metrics.active_connections?.values?.max || 0}</p>
    </div>
  </div>
</body>
</html>
`;
}

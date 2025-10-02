# Пример вывода K6 тестов

## Успешное прохождение всех тестов

```
========================================
  K6 LOAD TESTING SUITE
========================================

✓ k6 is installed: k6 v0.47.0

✓ Created reports directory: k6/reports

Test Configuration:
  Base URL: http://localhost:8787
  WebSocket URL: ws://localhost:8787
  Quick mode: False
  Detailed mode: False

Starting test suite...

========================================
Running: websocket-load
Testing 10 rooms × 10-20 players with WebSocket connections
========================================

          /\      |‾‾| /‾‾/   /‾‾/   
     /\  /  \     |  |/  /   /  /    
    /  \/    \    |     (   /   ‾‾\  
   /          \   |  |\  \ |  (‾)  | 
  / __________ \  |__| \__\ \_____/ .io

  execution: local
     script: k6/websocket-load-test.js
     output: json (k6/reports/websocket-load_20240929_143025.json)

  scenarios: (100.00%) 1 scenario, 200 max VUs, 11m30s max duration
           * default: Up to 200 looping VUs for 11m0s over 5 stages

     ✓ WebSocket connection established
     ✓ Joined room successfully
     ✓ tick has remainingMs
     ✓ tick has serverTime
     ✓ tick latency < 200ms

     checks.........................: 98.50% ✓ 14775    ✗ 225
     connection_success_rate........: 96.50% ✓ 193      ✗ 7
     room_join_success_rate.........: 97.20% ✓ 194      ✗ 6
     round_tick_latency.............: avg=87.23ms min=12.45ms med=76.34ms max=189.67ms p(95)=142.56ms
     ticks_over_200ms...............: 2
     ticks_received.................: 8562
     ws_connections.................: 200
     ws_errors......................: 7

running (11m03.2s), 000/200 VUs, 200 complete and 0 interrupted iterations

✓ websocket-load PASSED (Duration: 663.45s)
  Report saved to: k6/reports/websocket-load_20240929_143025.json

========================================
Running: round-tick-stress
Testing round:tick stability without lags >200ms
========================================

          /\      |‾‾| /‾‾/   /‾‾/   
     /\  /  \     |  |/  /   /  /    
    /  \/    \    |     (   /   ‾‾\  
   /          \   |  |\  \ |  (‾)  | 
  / __________ \  |__| \__\ \_____/ .io

  execution: local
     script: k6/round-tick-stress-test.js
     output: json (k6/reports/round-tick-stress_20240929_144728.json)

  scenarios: (100.00%) 1 scenario, 200 max VUs, 6m50s max duration
           * tick_stress: Up to 200 looping VUs for 6m30s over 5 stages

     ✓ tick has remainingMs
     ✓ tick has serverTime
     ✓ tick has endAtMs
     ✓ latency under 200ms
     ✓ remainingMs is positive

     checks.........................: 99.85% ✓ 23951    ✗ 36
     tick_latency...................: avg=43.21ms min=8.12ms med=38.67ms max=187.34ms p(50)=38.67ms p(95)=89.45ms p(99)=142.78ms
     tick_jitter....................: avg=18.45ms min=0.23ms med=15.34ms max=98.76ms p(95)=45.67ms
     tick_consistency_rate..........: 98.20% ✓ 23569    ✗ 432
     ticks_late_over_200ms..........: 3
     ticks_missed...................: 8
     ticks_received.................: 24001
     active_connections.............: max=200
     average_tick_rate_per_sec......: 1.02

running (06m32.1s), 000/200 VUs, 200 complete and 0 interrupted iterations

✓ round-tick-stress PASSED (Duration: 392.34s)
  Report saved to: k6/reports/round-tick-stress_20240929_144728.json

========================================
Running: hls-streaming
Testing 5 concurrent rooms with HLS streaming
========================================

          /\      |‾‾| /‾‾/   /‾‾/   
     /\  /  \     |  |/  /   /  /    
    /  \/    \    |     (   /   ‾‾\  
   /          \   |  |\  \ |  (‾)  | 
  / __________ \  |__| \__\ \_____/ .io

  execution: local
     script: k6/hls-streaming-test.js
     output: json (k6/reports/hls-streaming_20240929_145800.json)

  scenarios: (100.00%) 1 scenario, 100 max VUs, 7m15s max duration
           * hls_streaming: Up to 100 looping VUs for 6m30s over 5 stages

     ✓ manifest status is 200
     ✓ manifest is m3u8
     ✓ manifest loaded quickly
     ✓ segment status is 200
     ✓ segment is MPEG-TS
     ✓ segment loaded in time
     ✓ HLS stream successful
     ✓ media sync event valid
     ✓ sync latency acceptable

     checks.........................: 97.80% ✓ 8932     ✗ 201
     hls_manifest_fetches...........: 512
     hls_manifest_load_time.........: avg=234.56ms min=87.23ms med=198.45ms max=487.89ms p(95)=412.34ms p(99)=465.78ms
     hls_segment_fetches............: 4096
     hls_segment_load_time..........: avg=567.89ms min=123.45ms med=512.34ms max=987.65ms p(95)=845.67ms p(99)=923.45ms
     hls_stream_quality_rate........: 96.80% ✓ 496      ✗ 16
     hls_buffering_events...........: 12
     hls_errors.....................: 18
     media_sync_latency.............: avg=145.67ms min=45.23ms med=128.90ms max=289.34ms p(95)=234.56ms
     active_hls_streams.............: max=100

running (06m45.3s), 000/100 VUs, 100 complete and 0 interrupted iterations

✓ hls-streaming PASSED (Duration: 405.67s)
  Report saved to: k6/reports/hls-streaming_20240929_145800.json

========================================
  OVERALL TEST RESULTS
========================================

✓ WebSocket : PASSED
✓ RoundTick : PASSED
✓ HLS : PASSED

Summary:
  Passed: 3 / 3
  Failed: 0 / 3
  Total Duration: 24.35 minutes

Summary report saved to: k6/reports/summary_20240929_150045.json

✓ All tests passed!
```

## Пример неудачного прохождения

```
========================================
Running: round-tick-stress
Testing round:tick stability without lags >200ms
========================================

     ✓ tick has remainingMs
     ✓ tick has serverTime
     ✗ latency under 200ms
       ↳  85% — ✓ 20400 / ✗ 3600

     checks.........................: 91.20% ✓ 21888    ✗ 2112
     tick_latency...................: avg=189.45ms min=12.34ms med=178.90ms max=512.67ms p(50)=178.90ms p(95)=298.45ms p(99)=412.78ms ✗
     tick_jitter....................: avg=67.89ms min=0.45ms med=54.32ms max=234.56ms p(95)=145.67ms ✗
     tick_consistency_rate..........: 87.40% ✓ 20976    ✗ 3024 ✗
     ticks_late_over_200ms..........: 156 ✗
     ticks_missed...................: 48 ✗

✗ round-tick-stress FAILED (Duration: 392.34s)
  Report saved to: k6/reports/round-tick-stress_20240929_144728.json

========================================
  OVERALL TEST RESULTS
========================================

✓ WebSocket : PASSED
✗ RoundTick : FAILED
✓ HLS : PASSED

Summary:
  Passed: 2 / 3
  Failed: 1 / 3
  Total Duration: 24.35 minutes

✗ Some tests failed!

Exit code: 1
```

## HTML отчёт (сводный)

После запуска откройте `k6/reports/summary_20240929_150045.html`:

```html
🚀 K6 Load Test Report
Erudit Battle Performance Testing
2024-09-29 15:00:45

📊 Summary:
┌─────────────────┬────────┐
│ Passed Tests    │   3    │
│ Failed Tests    │   0    │
│ Total Tests     │   3    │
│ Duration        │ 24.35  │
└─────────────────┴────────┘

🔧 Test Configuration:
  Base URL: http://localhost:8787
  WebSocket URL: ws://localhost:8787
  Quick Mode: No
  Detailed Mode: No

✅ Test Results:

🔌 WebSocket - PASSED
  WebSocket Load Test - 10 rooms × 10-20 players
  ✓ All thresholds passed. Performance is within acceptable limits.

⏱️ RoundTick - PASSED
  Round:Tick Stress Test - Stability without lags >200ms
  ✓ All thresholds passed. Performance is within acceptable limits.

📹 HLS - PASSED
  HLS Streaming Test - 5 concurrent rooms with media
  ✓ All thresholds passed. Performance is within acceptable limits.

✓ All tests passed successfully!
```

## Детальный HTML отчёт (round:tick)

`k6/reports/tick-performance.html`:

```
========================================
ROUND:TICK PERFORMANCE TEST SUMMARY
========================================

Tick Latency:
  - Avg: 43.21ms
  - Min: 8.12ms
  - Max: 187.34ms
  - P95: 89.45ms
  - P99: 142.78ms

Tick Jitter:
  - Avg: 18.45ms
  - P95: 45.67ms

Tick Consistency:
  - Total ticks: 24001
  - Missed ticks: 8
  - Late ticks (>200ms): 3
  - Consistency rate: 98.20%

Connections:
  - Max concurrent: 200

✓ Test PASSED
```

## JSON отчёт (пример структуры)

`k6/reports/summary_20240929_150045.json`:

```json
{
  "timestamp": "2024-09-29 15:00:45",
  "duration_minutes": 24.35,
  "tests": {
    "WebSocket": "PASSED",
    "RoundTick": "PASSED",
    "HLS": "PASSED"
  },
  "passed": 3,
  "failed": 0,
  "total": 3,
  "config": {
    "base_url": "http://localhost:8787",
    "ws_url": "ws://localhost:8787",
    "quick": false,
    "detailed": false
  }
}
```

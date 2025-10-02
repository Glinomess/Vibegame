/**
 * Генератор отчетов для k6 тестов
 * Создает сводный HTML отчет со всеми метриками
 * 
 * Использование:
 *   node k6/utils/generate-report.js k6/reports/summary_*.json
 */

const fs = require('fs');
const path = require('path');

// Parse command line arguments
const args = process.argv.slice(2);
if (args.length === 0) {
  console.error('Usage: node generate-report.js <summary-json-file>');
  console.error('Example: node generate-report.js k6/reports/summary_20240101_120000.json');
  process.exit(1);
}

const summaryFile = args[0];

// Read summary JSON
if (!fs.existsSync(summaryFile)) {
  console.error(`Error: File not found: ${summaryFile}`);
  process.exit(1);
}

const summary = JSON.parse(fs.readFileSync(summaryFile, 'utf8'));

// Generate HTML report
const html = `
<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>K6 Load Test Report - ${summary.timestamp}</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    
    body {
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      padding: 20px;
      min-height: 100vh;
    }
    
    .container {
      max-width: 1400px;
      margin: 0 auto;
      background: white;
      border-radius: 16px;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
      overflow: hidden;
    }
    
    .header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 40px;
      text-align: center;
    }
    
    .header h1 {
      font-size: 2.5em;
      margin-bottom: 10px;
      text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.2);
    }
    
    .header .subtitle {
      font-size: 1.2em;
      opacity: 0.9;
    }
    
    .summary {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
      gap: 20px;
      padding: 40px;
      background: #f8f9fa;
    }
    
    .summary-card {
      background: white;
      padding: 30px;
      border-radius: 12px;
      box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
      text-align: center;
      transition: transform 0.3s ease, box-shadow 0.3s ease;
    }
    
    .summary-card:hover {
      transform: translateY(-5px);
      box-shadow: 0 8px 12px rgba(0, 0, 0, 0.15);
    }
    
    .summary-card .value {
      font-size: 3em;
      font-weight: bold;
      margin: 10px 0;
    }
    
    .summary-card .label {
      font-size: 1em;
      color: #666;
      text-transform: uppercase;
      letter-spacing: 1px;
    }
    
    .summary-card.passed .value {
      color: #4CAF50;
    }
    
    .summary-card.failed .value {
      color: #f44336;
    }
    
    .summary-card.duration .value {
      color: #2196F3;
    }
    
    .content {
      padding: 40px;
    }
    
    .test-section {
      margin-bottom: 40px;
      border-radius: 12px;
      overflow: hidden;
      box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
    }
    
    .test-header {
      padding: 20px 30px;
      font-size: 1.5em;
      font-weight: bold;
      color: white;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    
    .test-header.passed {
      background: linear-gradient(135deg, #4CAF50, #45a049);
    }
    
    .test-header.failed {
      background: linear-gradient(135deg, #f44336, #da190b);
    }
    
    .test-body {
      background: white;
      padding: 30px;
    }
    
    .status-badge {
      background: rgba(255, 255, 255, 0.2);
      padding: 8px 16px;
      border-radius: 20px;
      font-size: 0.8em;
      font-weight: normal;
    }
    
    .metric-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
      gap: 15px;
      margin-top: 20px;
    }
    
    .metric {
      background: #f8f9fa;
      padding: 15px;
      border-radius: 8px;
      border-left: 4px solid #667eea;
    }
    
    .metric .metric-name {
      font-size: 0.9em;
      color: #666;
      margin-bottom: 5px;
    }
    
    .metric .metric-value {
      font-size: 1.5em;
      font-weight: bold;
      color: #333;
    }
    
    .footer {
      background: #333;
      color: white;
      text-align: center;
      padding: 20px;
      font-size: 0.9em;
    }
    
    .config-section {
      background: #e3f2fd;
      padding: 20px;
      border-radius: 8px;
      margin-bottom: 30px;
    }
    
    .config-section h3 {
      color: #1976D2;
      margin-bottom: 15px;
    }
    
    .config-item {
      display: flex;
      justify-content: space-between;
      padding: 10px;
      border-bottom: 1px solid #bbdefb;
    }
    
    .config-item:last-child {
      border-bottom: none;
    }
    
    .config-label {
      font-weight: bold;
      color: #555;
    }
    
    .config-value {
      color: #333;
      font-family: monospace;
    }
    
    @media (max-width: 768px) {
      .summary {
        grid-template-columns: 1fr;
      }
      
      .header h1 {
        font-size: 1.8em;
      }
      
      .metric-grid {
        grid-template-columns: 1fr;
      }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🚀 K6 Load Test Report</h1>
      <div class="subtitle">Erudit Battle Performance Testing</div>
      <div class="subtitle" style="margin-top: 10px; opacity: 0.8;">${summary.timestamp}</div>
    </div>
    
    <div class="summary">
      <div class="summary-card passed">
        <div class="label">Passed Tests</div>
        <div class="value">${summary.passed}</div>
      </div>
      
      <div class="summary-card failed">
        <div class="label">Failed Tests</div>
        <div class="value">${summary.failed}</div>
      </div>
      
      <div class="summary-card">
        <div class="label">Total Tests</div>
        <div class="value" style="color: #666;">${summary.total}</div>
      </div>
      
      <div class="summary-card duration">
        <div class="label">Duration</div>
        <div class="value">${summary.duration_minutes}<span style="font-size: 0.5em;">min</span></div>
      </div>
    </div>
    
    <div class="content">
      <div class="config-section">
        <h3>🔧 Test Configuration</h3>
        <div class="config-item">
          <span class="config-label">Base URL:</span>
          <span class="config-value">${summary.config.base_url}</span>
        </div>
        <div class="config-item">
          <span class="config-label">WebSocket URL:</span>
          <span class="config-value">${summary.config.ws_url}</span>
        </div>
        <div class="config-item">
          <span class="config-label">Quick Mode:</span>
          <span class="config-value">${summary.config.quick ? 'Yes' : 'No'}</span>
        </div>
        <div class="config-item">
          <span class="config-label">Detailed Mode:</span>
          <span class="config-value">${summary.config.detailed ? 'Yes' : 'No'}</span>
        </div>
      </div>
      
      ${generateTestSections(summary.tests)}
    </div>
    
    <div class="footer">
      <p>Generated by K6 Load Testing Suite | Erudit Battle</p>
      <p style="margin-top: 10px; opacity: 0.7;">
        ${summary.failed === 0 ? '✓ All tests passed successfully!' : '⚠ Some tests require attention'}
      </p>
    </div>
  </div>
</body>
</html>
`;

function generateTestSections(tests) {
  const testDescriptions = {
    'WebSocket': {
      icon: '🔌',
      description: 'WebSocket Load Test - 10 rooms × 10-20 players',
      metrics: [
        'Connection Success Rate',
        'Room Join Success Rate',
        'WebSocket Connections',
        'Round Tick Latency (P95)',
        'WebSocket Errors'
      ]
    },
    'RoundTick': {
      icon: '⏱️',
      description: 'Round:Tick Stress Test - Stability without lags >200ms',
      metrics: [
        'Tick Latency (P50)',
        'Tick Latency (P95)',
        'Tick Latency (P99)',
        'Tick Jitter (P95)',
        'Tick Consistency Rate',
        'Ticks Missed',
        'Ticks Late (>200ms)'
      ]
    },
    'HLS': {
      icon: '📹',
      description: 'HLS Streaming Test - 5 concurrent rooms with media',
      metrics: [
        'Manifest Load Time (P95)',
        'Segment Load Time (P95)',
        'Stream Quality Rate',
        'Buffering Events',
        'HLS Errors',
        'Media Sync Latency (P95)'
      ]
    }
  };
  
  return Object.entries(tests).map(([testName, status]) => {
    const testInfo = testDescriptions[testName] || { 
      icon: '📊', 
      description: testName,
      metrics: [] 
    };
    const isPassed = status === 'PASSED';
    
    return `
      <div class="test-section">
        <div class="test-header ${isPassed ? 'passed' : 'failed'}">
          <span>${testInfo.icon} ${testName}</span>
          <span class="status-badge">${status}</span>
        </div>
        <div class="test-body">
          <p style="color: #666; margin-bottom: 15px;">${testInfo.description}</p>
          <div class="metric-grid">
            ${testInfo.metrics.map(metric => `
              <div class="metric">
                <div class="metric-name">${metric}</div>
                <div class="metric-value">-</div>
              </div>
            `).join('')}
          </div>
          <p style="margin-top: 20px; color: #888; font-size: 0.9em;">
            ${isPassed 
              ? '✓ All thresholds passed. Performance is within acceptable limits.'
              : '✗ Some thresholds failed. Review detailed metrics in JSON reports.'
            }
          </p>
        </div>
      </div>
    `;
  }).join('');
}

// Save HTML report
const reportDir = path.dirname(summaryFile);
const reportName = path.basename(summaryFile, '.json') + '.html';
const reportPath = path.join(reportDir, reportName);

fs.writeFileSync(reportPath, html, 'utf8');

console.log('✓ HTML report generated successfully!');
console.log(`  Location: ${reportPath}`);
console.log('');
console.log('To view the report, open it in your browser:');
console.log(`  ${reportPath}`);

<template>
  <div class="monitoring-dashboard">
    <div class="dashboard-header">
      <h1>📊 Observability Dashboard</h1>
      <div class="status-indicator" :class="overallStatus">
        {{ overallStatusText }}
      </div>
    </div>

    <div class="dashboard-grid">
      <!-- SLO Status Card -->
      <div class="card slo-status">
        <h2>🎯 SLO Status</h2>
        <div class="slo-metrics">
          <div class="metric" :class="{ alert: sloStatus.mediaStartSkewP95 > 120 }">
            <span class="label">Media Start Skew P95:</span>
            <span class="value">{{ sloStatus.mediaStartSkewP95.toFixed(2) }}ms</span>
            <span class="threshold">(threshold: 120ms)</span>
          </div>
          <div class="metric" :class="{ alert: sloStatus.errorRate > 1.0 }">
            <span class="label">Error Rate:</span>
            <span class="value">{{ sloStatus.errorRate.toFixed(2) }}%</span>
            <span class="threshold">(threshold: 1%)</span>
          </div>
          <div class="metric" :class="{ alert: sloStatus.http5xxRate > 0.5 }">
            <span class="label">HTTP 5xx Rate:</span>
            <span class="value">{{ sloStatus.http5xxRate.toFixed(2) }}%</span>
            <span class="threshold">(threshold: 0.5%)</span>
          </div>
        </div>
        <div v-if="sloStatus.alerts.length > 0" class="alerts">
          <h3>🚨 Active Alerts</h3>
          <ul>
            <li v-for="alert in sloStatus.alerts" :key="alert" class="alert-item">
              {{ alert }}
            </li>
          </ul>
        </div>
      </div>

      <!-- Conversions Card -->
      <div class="card conversions">
        <h2>📈 Conversions</h2>
        <div class="conversion-metrics">
          <div class="metric">
            <span class="label">Rooms Created:</span>
            <span class="value">{{ dashboardMetrics.conversions.roomCreated }}</span>
          </div>
          <div class="metric">
            <span class="label">Players Joined:</span>
            <span class="value">{{ dashboardMetrics.conversions.playerJoined }}</span>
          </div>
          <div class="metric">
            <span class="label">Rounds Started:</span>
            <span class="value">{{ dashboardMetrics.conversions.roundStarted }}</span>
          </div>
          <div class="metric">
            <span class="label">Answers Submitted:</span>
            <span class="value">{{ dashboardMetrics.conversions.answerSubmitted }}</span>
          </div>
        </div>
      </div>

      <!-- Latency Card -->
      <div class="card latencies">
        <h2>⏱️ Latencies</h2>
        <div class="latency-metrics">
          <div class="latency-group">
            <h3>Media Start Skew</h3>
            <div class="metric">
              <span class="label">P50:</span>
              <span class="value">{{ dashboardMetrics.latencies.mediaStartSkew.p50.toFixed(2) }}ms</span>
            </div>
            <div class="metric">
              <span class="label">P95:</span>
              <span class="value">{{ dashboardMetrics.latencies.mediaStartSkew.p95.toFixed(2) }}ms</span>
            </div>
            <div class="metric">
              <span class="label">P99:</span>
              <span class="value">{{ dashboardMetrics.latencies.mediaStartSkew.p99.toFixed(2) }}ms</span>
            </div>
          </div>
          <div class="latency-group">
            <h3>HTTP Response Time</h3>
            <div class="metric">
              <span class="label">P50:</span>
              <span class="value">{{ dashboardMetrics.latencies.httpResponseTime.p50.toFixed(2) }}ms</span>
            </div>
            <div class="metric">
              <span class="label">P95:</span>
              <span class="value">{{ dashboardMetrics.latencies.httpResponseTime.p95.toFixed(2) }}ms</span>
            </div>
            <div class="metric">
              <span class="label">P99:</span>
              <span class="value">{{ dashboardMetrics.latencies.httpResponseTime.p99.toFixed(2) }}ms</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Errors Card -->
      <div class="card errors">
        <h2>❌ Errors</h2>
        <div class="error-metrics">
          <div class="metric">
            <span class="label">Total Errors:</span>
            <span class="value">{{ dashboardMetrics.errors.total }}</span>
          </div>
          <div v-if="Object.keys(dashboardMetrics.errors.byType).length > 0" class="error-types">
            <h3>By Type</h3>
            <div v-for="(count, type) in dashboardMetrics.errors.byType" :key="type" class="metric">
              <span class="label">{{ type }}:</span>
              <span class="value">{{ count }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="dashboard-actions">
      <button @click="refreshData" :disabled="loading" class="btn btn-primary">
        {{ loading ? 'Refreshing...' : 'Refresh Data' }}
      </button>
      <button @click="sendTestAlert" :disabled="loading" class="btn btn-secondary">
        Send Test Alert
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import axios from 'axios';

interface SLOStatus {
  mediaStartSkewP95: number;
  errorRate: number;
  http5xxRate: number;
  alerts: string[];
}

interface DashboardMetrics {
  conversions: {
    roomCreated: number;
    playerJoined: number;
    roundStarted: number;
    answerSubmitted: number;
  };
  latencies: {
    mediaStartSkew: {
      p50: number;
      p95: number;
      p99: number;
    };
    httpResponseTime: {
      p50: number;
      p95: number;
      p99: number;
    };
  };
  errors: {
    total: number;
    byType: Record<string, number>;
  };
}

const loading = ref(false);
const sloStatus = ref<SLOStatus>({
  mediaStartSkewP95: 0,
  errorRate: 0,
  http5xxRate: 0,
  alerts: [],
});

const dashboardMetrics = ref<DashboardMetrics>({
  conversions: {
    roomCreated: 0,
    playerJoined: 0,
    roundStarted: 0,
    answerSubmitted: 0,
  },
  latencies: {
    mediaStartSkew: { p50: 0, p95: 0, p99: 0 },
    httpResponseTime: { p50: 0, p95: 0, p99: 0 },
  },
  errors: {
    total: 0,
    byType: {},
  },
});

const overallStatus = computed(() => {
  if (sloStatus.value.alerts.length === 0) return 'healthy';
  if (sloStatus.value.alerts.some(alert => alert.includes('critical') || alert.includes('Critical'))) return 'critical';
  if (sloStatus.value.alerts.some(alert => alert.includes('high') || alert.includes('High'))) return 'warning';
  return 'warning';
});

const overallStatusText = computed(() => {
  switch (overallStatus.value) {
    case 'healthy': return '✅ All Systems Healthy';
    case 'warning': return '⚠️ Warning';
    case 'critical': return '🚨 Critical Issues';
    default: return '❓ Unknown';
  }
});

async function refreshData() {
  loading.value = true;
  try {
    const [sloResponse, dashboardResponse] = await Promise.all([
      axios.get('/api/monitoring/slo-status'),
      axios.get('/api/monitoring/dashboard'),
    ]);
    
    sloStatus.value = sloResponse.data;
    dashboardMetrics.value = dashboardResponse.data;
  } catch (error) {
    console.error('Failed to refresh monitoring data:', error);
  } finally {
    loading.value = false;
  }
}

async function sendTestAlert() {
  loading.value = true;
  try {
    await axios.post('/api/monitoring/send-test-alert', {
      type: 'slo_violation',
      severity: 'medium',
    });
    alert('Test alert sent successfully!');
  } catch (error) {
    console.error('Failed to send test alert:', error);
    alert('Failed to send test alert');
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  refreshData();
  // Auto-refresh every 30 seconds
  setInterval(refreshData, 30000);
});
</script>

<style scoped>
.monitoring-dashboard {
  padding: 2rem;
  max-width: 1200px;
  margin: 0 auto;
}

.dashboard-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2rem;
}

.dashboard-header h1 {
  margin: 0;
  color: #1f2937;
}

.status-indicator {
  padding: 0.5rem 1rem;
  border-radius: 0.5rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.status-indicator.healthy {
  background-color: #d1fae5;
  color: #065f46;
}

.status-indicator.warning {
  background-color: #fef3c7;
  color: #92400e;
}

.status-indicator.critical {
  background-color: #fee2e2;
  color: #991b1b;
}

.dashboard-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 1.5rem;
  margin-bottom: 2rem;
}

.card {
  background: white;
  border-radius: 0.75rem;
  padding: 1.5rem;
  box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06);
  border: 1px solid #e5e7eb;
}

.card h2 {
  margin: 0 0 1rem 0;
  color: #1f2937;
  font-size: 1.25rem;
  font-weight: 600;
}

.slo-metrics .metric {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.5rem 0;
  border-bottom: 1px solid #f3f4f6;
}

.slo-metrics .metric:last-child {
  border-bottom: none;
}

.slo-metrics .metric.alert {
  background-color: #fef2f2;
  color: #991b1b;
  padding: 0.5rem;
  border-radius: 0.375rem;
  margin: 0.25rem 0;
}

.metric .label {
  font-weight: 500;
  color: #6b7280;
}

.metric .value {
  font-weight: 600;
  color: #1f2937;
}

.metric .threshold {
  font-size: 0.875rem;
  color: #9ca3af;
}

.alerts {
  margin-top: 1rem;
  padding-top: 1rem;
  border-top: 1px solid #e5e7eb;
}

.alerts h3 {
  margin: 0 0 0.5rem 0;
  color: #dc2626;
  font-size: 1rem;
}

.alerts ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

.alert-item {
  padding: 0.5rem;
  background-color: #fef2f2;
  color: #991b1b;
  border-radius: 0.375rem;
  margin-bottom: 0.5rem;
  font-size: 0.875rem;
}

.conversion-metrics {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
}

.latency-metrics {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}

.latency-group h3 {
  margin: 0 0 0.75rem 0;
  color: #374151;
  font-size: 1rem;
  font-weight: 600;
}

.latency-group .metric {
  display: flex;
  justify-content: space-between;
  padding: 0.25rem 0;
}

.error-types {
  margin-top: 1rem;
  padding-top: 1rem;
  border-top: 1px solid #e5e7eb;
}

.error-types h3 {
  margin: 0 0 0.5rem 0;
  color: #374151;
  font-size: 1rem;
  font-weight: 600;
}

.dashboard-actions {
  display: flex;
  gap: 1rem;
  justify-content: center;
}

.btn {
  padding: 0.75rem 1.5rem;
  border-radius: 0.5rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  border: none;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-primary {
  background-color: #3b82f6;
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background-color: #2563eb;
}

.btn-secondary {
  background-color: #6b7280;
  color: white;
}

.btn-secondary:hover:not(:disabled) {
  background-color: #4b5563;
}

@media (max-width: 768px) {
  .dashboard-grid {
    grid-template-columns: 1fr;
  }
  
  .conversion-metrics,
  .latency-metrics {
    grid-template-columns: 1fr;
  }
  
  .dashboard-actions {
    flex-direction: column;
  }
}
</style>

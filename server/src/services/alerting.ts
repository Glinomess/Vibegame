import axios from 'axios';

export interface AlertConfig {
  slackWebhookUrl?: string;
  emailConfig?: {
    smtpHost: string;
    smtpPort: number;
    smtpUser: string;
    smtpPass: string;
    fromEmail: string;
    toEmails: string[];
  };
}

export interface Alert {
  id: string;
  type: 'slo_violation' | 'error_spike' | 'performance_degradation';
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  message: string;
  metrics: Record<string, any>;
  timestamp: number;
  roomId?: string;
  roundType?: string;
}

export class AlertingService {
  private config: AlertConfig;
  private sentAlerts: Map<string, number> = new Map();
  private cooldownPeriods = {
    low: 5 * 60 * 1000, // 5 minutes
    medium: 3 * 60 * 1000, // 3 minutes
    high: 1 * 60 * 1000, // 1 minute
    critical: 30 * 1000, // 30 seconds
  };

  constructor(config: AlertConfig) {
    this.config = config;
  }

  /**
   * Send alert for SLO violations
   */
  async sendSLOAlert(
    type: 'media_start_skew' | 'error_rate' | 'http_5xx_rate',
    currentValue: number,
    threshold: number,
    roomId?: string,
    roundType?: string
  ) {
    const severity = this.getSeverityForSLO(type, currentValue, threshold);
    const alertId = `slo_${type}_${roomId || 'global'}`;
    
    if (this.isInCooldown(alertId, severity)) {
      return;
    }
    
    const alert: Alert = {
      id: alertId,
      type: 'slo_violation',
      severity,
      title: `SLO Violation: ${this.getSLOTypeName(type)}`,
      message: this.getSLOMessage(type, currentValue, threshold),
      metrics: {
        currentValue,
        threshold,
        roomId,
        roundType,
      },
      timestamp: Date.now(),
      roomId,
      roundType,
    };
    
    await this.sendAlert(alert);
    this.sentAlerts.set(alertId, Date.now());
  }

  /**
   * Send alert for error spikes
   */
  async sendErrorSpikeAlert(
    errorType: string,
    count: number,
    timeWindow: string,
    roomId?: string
  ) {
    const severity = count > 100 ? 'critical' : count > 50 ? 'high' : 'medium';
    const alertId = `error_spike_${errorType}_${roomId || 'global'}`;
    
    if (this.isInCooldown(alertId, severity)) {
      return;
    }
    
    const alert: Alert = {
      id: alertId,
      type: 'error_spike',
      severity,
      title: `Error Spike: ${errorType}`,
      message: `${count} errors of type "${errorType}" occurred in the last ${timeWindow}`,
      metrics: {
        errorType,
        count,
        timeWindow,
        roomId,
      },
      timestamp: Date.now(),
      roomId,
    };
    
    await this.sendAlert(alert);
    this.sentAlerts.set(alertId, Date.now());
  }

  /**
   * Send alert for performance degradation
   */
  async sendPerformanceAlert(
    metric: string,
    currentValue: number,
    baselineValue: number,
    roomId?: string,
    roundType?: string
  ) {
    const degradationPercent = ((currentValue - baselineValue) / baselineValue) * 100;
    const severity = degradationPercent > 200 ? 'critical' : 
                   degradationPercent > 100 ? 'high' : 
                   degradationPercent > 50 ? 'medium' : 'low';
    
    const alertId = `performance_${metric}_${roomId || 'global'}`;
    
    if (this.isInCooldown(alertId, severity)) {
      return;
    }
    
    const alert: Alert = {
      id: alertId,
      type: 'performance_degradation',
      severity,
      title: `Performance Degradation: ${metric}`,
      message: `${metric} degraded by ${degradationPercent.toFixed(1)}% (${currentValue} vs ${baselineValue})`,
      metrics: {
        metric,
        currentValue,
        baselineValue,
        degradationPercent,
        roomId,
        roundType,
      },
      timestamp: Date.now(),
      roomId,
      roundType,
    };
    
    await this.sendAlert(alert);
    this.sentAlerts.set(alertId, Date.now());
  }

  /**
   * Send alert via configured channels
   */
  private async sendAlert(alert: Alert) {
    const promises = [];
    
    if (this.config.slackWebhookUrl) {
      promises.push(this.sendSlackAlert(alert));
    }
    
    if (this.config.emailConfig) {
      promises.push(this.sendEmailAlert(alert));
    }
    
    await Promise.allSettled(promises);
  }

  /**
   * Send alert to Slack
   */
  private async sendSlackAlert(alert: Alert) {
    if (!this.config.slackWebhookUrl) return;
    
    const color = this.getSeverityColor(alert.severity);
    const emoji = this.getSeverityEmoji(alert.severity);
    
    const payload = {
      text: `${emoji} ${alert.title}`,
      attachments: [
        {
          color,
          fields: [
            {
              title: 'Message',
              value: alert.message,
              short: false,
            },
            {
              title: 'Severity',
              value: alert.severity.toUpperCase(),
              short: true,
            },
            {
              title: 'Timestamp',
              value: new Date(alert.timestamp).toISOString(),
              short: true,
            },
            ...(alert.roomId ? [{
              title: 'Room ID',
              value: alert.roomId,
              short: true,
            }] : []),
            ...(alert.roundType ? [{
              title: 'Round Type',
              value: alert.roundType,
              short: true,
            }] : []),
          ],
          footer: 'Erudit Battle Monitoring',
          ts: Math.floor(alert.timestamp / 1000),
        },
      ],
    };
    
    try {
      await axios.post(this.config.slackWebhookUrl, payload, {
        headers: { 'Content-Type': 'application/json' },
        timeout: 5000,
      });
      console.log(`Slack alert sent: ${alert.id}`);
    } catch (error) {
      console.error('Failed to send Slack alert:', error);
    }
  }

  /**
   * Send alert via email
   */
  private async sendEmailAlert(alert: Alert) {
    if (!this.config.emailConfig) return;
    
    // For now, we'll just log the email alert
    // In a real implementation, you'd use nodemailer or similar
    console.log('Email alert would be sent:', {
      to: this.config.emailConfig.toEmails,
      subject: `[${alert.severity.toUpperCase()}] ${alert.title}`,
      body: this.formatEmailBody(alert),
    });
  }

  /**
   * Check if alert is in cooldown period
   */
  private isInCooldown(alertId: string, severity: Alert['severity']): boolean {
    const lastSent = this.sentAlerts.get(alertId);
    if (!lastSent) return false;
    
    const cooldown = this.cooldownPeriods[severity];
    return Date.now() - lastSent < cooldown;
  }

  /**
   * Get severity level for SLO violations
   */
  private getSeverityForSLO(type: string, currentValue: number, threshold: number): Alert['severity'] {
    const ratio = currentValue / threshold;
    
    if (ratio > 3) return 'critical';
    if (ratio > 2) return 'high';
    if (ratio > 1.5) return 'medium';
    return 'low';
  }

  /**
   * Get SLO type display name
   */
  private getSLOTypeName(type: string): string {
    const names = {
      media_start_skew: 'Media Start Skew',
      error_rate: 'Error Rate',
      http_5xx_rate: 'HTTP 5xx Rate',
    };
    return names[type as keyof typeof names] || type;
  }

  /**
   * Get SLO violation message
   */
  private getSLOMessage(type: string, currentValue: number, threshold: number): string {
    const names = {
      media_start_skew: `Media start skew P95 is ${currentValue.toFixed(2)}ms (threshold: ${threshold}ms)`,
      error_rate: `Error rate is ${currentValue.toFixed(2)}% (threshold: ${threshold}%)`,
      http_5xx_rate: `HTTP 5xx rate is ${currentValue.toFixed(2)}% (threshold: ${threshold}%)`,
    };
    return names[type as keyof typeof names] || `${type}: ${currentValue} (threshold: ${threshold})`;
  }

  /**
   * Get severity color for Slack
   */
  private getSeverityColor(severity: Alert['severity']): string {
    const colors = {
      low: '#36a64f', // green
      medium: '#ffaa00', // yellow
      high: '#ff6600', // orange
      critical: '#ff0000', // red
    };
    return colors[severity];
  }

  /**
   * Get severity emoji for Slack
   */
  private getSeverityEmoji(severity: Alert['severity']): string {
    const emojis = {
      low: '🟢',
      medium: '🟡',
      high: '🟠',
      critical: '🔴',
    };
    return emojis[severity];
  }

  /**
   * Format email body
   */
  private formatEmailBody(alert: Alert): string {
    return `
Alert: ${alert.title}
Severity: ${alert.severity.toUpperCase()}
Time: ${new Date(alert.timestamp).toISOString()}

Message:
${alert.message}

Metrics:
${JSON.stringify(alert.metrics, null, 2)}

${alert.roomId ? `Room ID: ${alert.roomId}` : ''}
${alert.roundType ? `Round Type: ${alert.roundType}` : ''}
    `.trim();
  }
}

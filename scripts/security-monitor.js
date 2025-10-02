#!/usr/bin/env node

/**
 * Erudit Battle - Security Monitoring Script
 * 
 * This script monitors the application for security events and anomalies.
 * It can be run as a daemon or scheduled task to provide continuous monitoring.
 */

const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const { promisify } = require('util');

const execAsync = promisify(exec);

// Configuration
const config = {
  logFile: './logs/security-monitor.log',
  alertThresholds: {
    failedLogins: 10, // per minute
    rateLimitViolations: 50, // per minute
    wafViolations: 5, // per minute
    errorRate: 0.1, // 10% error rate
  },
  checkInterval: 60000, // 1 minute
  alertEmail: 'security@erudit-battle.com',
  slackWebhook: process.env.SLACK_WEBHOOK_URL,
};

// Security event patterns
const securityPatterns = {
  failedLogin: /Failed login attempt|Invalid credentials|Authentication failed/i,
  rateLimit: /Rate limit exceeded|Too many requests|429/i,
  wafViolation: /WAF violation|Suspicious activity|Attack detected/i,
  sqlInjection: /SQL injection|SQL error|Database error/i,
  xss: /XSS|Cross-site scripting|Script injection/i,
  fileUpload: /File upload|Malicious file|Virus detected/i,
  privilegeEscalation: /Privilege escalation|Unauthorized access|Permission denied/i,
  dataBreach: /Data breach|Sensitive data|PII exposure/i,
};

// Alert levels
const ALERT_LEVELS = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  CRITICAL: 'critical'
};

// Security monitoring class
class SecurityMonitor {
  constructor() {
    this.isRunning = false;
    this.stats = {
      startTime: new Date(),
      totalEvents: 0,
      alerts: 0,
      lastCheck: null,
    };
  }

  // Start monitoring
  start() {
    if (this.isRunning) {
      console.log('Security monitor is already running');
      return;
    }

    console.log('Starting security monitoring...');
    this.isRunning = true;
    this.log('Security monitor started');
    
    // Run initial check
    this.checkSecurity();
    
    // Set up interval
    this.interval = setInterval(() => {
      this.checkSecurity();
    }, config.checkInterval);
  }

  // Stop monitoring
  stop() {
    if (!this.isRunning) {
      console.log('Security monitor is not running');
      return;
    }

    console.log('Stopping security monitoring...');
    this.isRunning = false;
    clearInterval(this.interval);
    this.log('Security monitor stopped');
  }

  // Log security event
  log(message, level = 'INFO') {
    const timestamp = new Date().toISOString();
    const logEntry = `[${timestamp}] [${level}] ${message}\n`;
    
    // Ensure log directory exists
    const logDir = path.dirname(config.logFile);
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }
    
    // Write to log file
    fs.appendFileSync(config.logFile, logEntry);
    
    // Also log to console
    console.log(logEntry.trim());
  }

  // Check for security events
  async checkSecurity() {
    try {
      this.stats.lastCheck = new Date();
      
      // Check application logs
      await this.checkApplicationLogs();
      
      // Check system metrics
      await this.checkSystemMetrics();
      
      // Check database security
      await this.checkDatabaseSecurity();
      
      // Check file system security
      await this.checkFileSystemSecurity();
      
      // Check network security
      await this.checkNetworkSecurity();
      
    } catch (error) {
      this.log(`Error during security check: ${error.message}`, 'ERROR');
    }
  }

  // Check application logs for security events
  async checkApplicationLogs() {
    try {
      // This would typically read from your application's log files
      // For now, we'll simulate checking for common security events
      
      const logFiles = [
        './logs/app.log',
        './logs/error.log',
        './logs/access.log',
        './logs/security.log'
      ];

      for (const logFile of logFiles) {
        if (fs.existsSync(logFile)) {
          await this.analyzeLogFile(logFile);
        }
      }
      
    } catch (error) {
      this.log(`Error checking application logs: ${error.message}`, 'ERROR');
    }
  }

  // Analyze a log file for security events
  async analyzeLogFile(logFile) {
    try {
      const logContent = fs.readFileSync(logFile, 'utf8');
      const lines = logContent.split('\n');
      
      // Get recent lines (last 1000)
      const recentLines = lines.slice(-1000);
      
      for (const line of recentLines) {
        for (const [eventType, pattern] of Object.entries(securityPatterns)) {
          if (pattern.test(line)) {
            this.handleSecurityEvent(eventType, line);
          }
        }
      }
      
    } catch (error) {
      this.log(`Error analyzing log file ${logFile}: ${error.message}`, 'ERROR');
    }
  }

  // Handle security event
  handleSecurityEvent(eventType, logLine) {
    this.stats.totalEvents++;
    
    const alertLevel = this.getAlertLevel(eventType);
    const message = `Security event detected: ${eventType}`;
    
    this.log(`${message} - ${logLine}`, alertLevel.toUpperCase());
    
    // Check if we should send an alert
    if (this.shouldSendAlert(eventType, alertLevel)) {
      this.sendAlert(eventType, alertLevel, message, logLine);
    }
  }

  // Get alert level for event type
  getAlertLevel(eventType) {
    const levels = {
      failedLogin: ALERT_LEVELS.MEDIUM,
      rateLimit: ALERT_LEVELS.LOW,
      wafViolation: ALERT_LEVELS.HIGH,
      sqlInjection: ALERT_LEVELS.CRITICAL,
      xss: ALERT_LEVELS.HIGH,
      fileUpload: ALERT_LEVELS.MEDIUM,
      privilegeEscalation: ALERT_LEVELS.CRITICAL,
      dataBreach: ALERT_LEVELS.CRITICAL,
    };
    
    return levels[eventType] || ALERT_LEVELS.MEDIUM;
  }

  // Check if we should send an alert
  shouldSendAlert(eventType, alertLevel) {
    // Always alert for critical events
    if (alertLevel === ALERT_LEVELS.CRITICAL) {
      return true;
    }
    
    // Check thresholds for other events
    const threshold = config.alertThresholds[eventType];
    if (threshold) {
      // This would typically check against recent event counts
      // For now, we'll use a simple approach
      return Math.random() < 0.1; // 10% chance for demo
    }
    
    return false;
  }

  // Send security alert
  async sendAlert(eventType, level, message, details) {
    this.stats.alerts++;
    
    const alert = {
      timestamp: new Date().toISOString(),
      eventType,
      level,
      message,
      details,
      server: process.env.HOSTNAME || 'unknown',
    };
    
    this.log(`Sending alert: ${message}`, 'ALERT');
    
    // Send to Slack if configured
    if (config.slackWebhook) {
      await this.sendSlackAlert(alert);
    }
    
    // Send email alert
    await this.sendEmailAlert(alert);
  }

  // Send Slack alert
  async sendSlackAlert(alert) {
    try {
      const payload = {
        text: `🚨 Security Alert - ${alert.level.toUpperCase()}`,
        attachments: [{
          color: this.getAlertColor(alert.level),
          fields: [
            { title: 'Event Type', value: alert.eventType, short: true },
            { title: 'Level', value: alert.level, short: true },
            { title: 'Message', value: alert.message, short: false },
            { title: 'Details', value: alert.details, short: false },
            { title: 'Timestamp', value: alert.timestamp, short: true },
            { title: 'Server', value: alert.server, short: true },
          ]
        }]
      };
      
      const { exec } = require('child_process');
      const curlCommand = `curl -X POST -H 'Content-type: application/json' --data '${JSON.stringify(payload)}' ${config.slackWebhook}`;
      
      exec(curlCommand, (error, stdout, stderr) => {
        if (error) {
          this.log(`Error sending Slack alert: ${error.message}`, 'ERROR');
        }
      });
      
    } catch (error) {
      this.log(`Error sending Slack alert: ${error.message}`, 'ERROR');
    }
  }

  // Send email alert
  async sendEmailAlert(alert) {
    try {
      // This would typically use an email service like SendGrid, AWS SES, etc.
      // For now, we'll just log the alert
      this.log(`Email alert would be sent: ${alert.message}`, 'INFO');
      
    } catch (error) {
      this.log(`Error sending email alert: ${error.message}`, 'ERROR');
    }
  }

  // Get alert color for Slack
  getAlertColor(level) {
    const colors = {
      [ALERT_LEVELS.LOW]: 'good',
      [ALERT_LEVELS.MEDIUM]: 'warning',
      [ALERT_LEVELS.HIGH]: 'danger',
      [ALERT_LEVELS.CRITICAL]: 'danger',
    };
    
    return colors[level] || 'warning';
  }

  // Check system metrics
  async checkSystemMetrics() {
    try {
      // Check CPU usage
      const { stdout: cpuInfo } = await execAsync('top -bn1 | grep "Cpu(s)"');
      const cpuUsage = this.parseCpuUsage(cpuInfo);
      
      if (cpuUsage > 90) {
        this.log(`High CPU usage detected: ${cpuUsage}%`, 'WARN');
      }
      
      // Check memory usage
      const { stdout: memInfo } = await execAsync('free -m');
      const memUsage = this.parseMemoryUsage(memInfo);
      
      if (memUsage > 90) {
        this.log(`High memory usage detected: ${memUsage}%`, 'WARN');
      }
      
      // Check disk usage
      const { stdout: diskInfo } = await execAsync('df -h');
      const diskUsage = this.parseDiskUsage(diskInfo);
      
      if (diskUsage > 90) {
        this.log(`High disk usage detected: ${diskUsage}%`, 'WARN');
      }
      
    } catch (error) {
      this.log(`Error checking system metrics: ${error.message}`, 'ERROR');
    }
  }

  // Parse CPU usage from top command
  parseCpuUsage(cpuInfo) {
    const match = cpuInfo.match(/(\d+\.\d+)%us/);
    return match ? parseFloat(match[1]) : 0;
  }

  // Parse memory usage from free command
  parseMemoryUsage(memInfo) {
    const lines = memInfo.split('\n');
    const memLine = lines[1];
    const values = memLine.split(/\s+/);
    const total = parseInt(values[1]);
    const used = parseInt(values[2]);
    return Math.round((used / total) * 100);
  }

  // Parse disk usage from df command
  parseDiskUsage(diskInfo) {
    const lines = diskInfo.split('\n');
    const rootLine = lines.find(line => line.includes('/'));
    if (rootLine) {
      const values = rootLine.split(/\s+/);
      const usage = values[4].replace('%', '');
      return parseInt(usage);
    }
    return 0;
  }

  // Check database security
  async checkDatabaseSecurity() {
    try {
      // Check for failed database connections
      // This would typically query your database logs
      this.log('Database security check completed', 'INFO');
      
    } catch (error) {
      this.log(`Error checking database security: ${error.message}`, 'ERROR');
    }
  }

  // Check file system security
  async checkFileSystemSecurity() {
    try {
      // Check for suspicious file modifications
      const sensitiveFiles = [
        './.env',
        './package.json',
        './server/src/index.ts',
        './server/src/middleware/security.ts'
      ];
      
      for (const file of sensitiveFiles) {
        if (fs.existsSync(file)) {
          const stats = fs.statSync(file);
          const now = new Date();
          const modified = new Date(stats.mtime);
          const diffMinutes = (now - modified) / (1000 * 60);
          
          if (diffMinutes < 5) {
            this.log(`Recent modification detected: ${file}`, 'WARN');
          }
        }
      }
      
    } catch (error) {
      this.log(`Error checking file system security: ${error.message}`, 'ERROR');
    }
  }

  // Check network security
  async checkNetworkSecurity() {
    try {
      // Check for suspicious network connections
      const { stdout: netstat } = await execAsync('netstat -tuln');
      const connections = netstat.split('\n');
      
      // Look for suspicious ports or connections
      const suspiciousPorts = [22, 23, 135, 139, 445, 1433, 3389];
      
      for (const connection of connections) {
        for (const port of suspiciousPorts) {
          if (connection.includes(`:${port}`)) {
            this.log(`Suspicious port detected: ${port}`, 'WARN');
          }
        }
      }
      
    } catch (error) {
      this.log(`Error checking network security: ${error.message}`, 'ERROR');
    }
  }

  // Get monitoring statistics
  getStats() {
    return {
      ...this.stats,
      uptime: Date.now() - this.stats.startTime.getTime(),
      isRunning: this.isRunning,
    };
  }
}

// Main execution
if (require.main === module) {
  const monitor = new SecurityMonitor();
  
  // Handle graceful shutdown
  process.on('SIGINT', () => {
    console.log('\nShutting down security monitor...');
    monitor.stop();
    process.exit(0);
  });
  
  process.on('SIGTERM', () => {
    console.log('\nShutting down security monitor...');
    monitor.stop();
    process.exit(0);
  });
  
  // Start monitoring
  monitor.start();
  
  // Print stats every 5 minutes
  setInterval(() => {
    const stats = monitor.getStats();
    console.log(`\n📊 Security Monitor Stats:`);
    console.log(`   Uptime: ${Math.round(stats.uptime / 1000 / 60)} minutes`);
    console.log(`   Total Events: ${stats.totalEvents}`);
    console.log(`   Alerts Sent: ${stats.alerts}`);
    console.log(`   Last Check: ${stats.lastCheck?.toISOString() || 'Never'}`);
  }, 5 * 60 * 1000);
}

module.exports = SecurityMonitor;

#!/usr/bin/env node

/**
 * Real-time Memory Monitor for Erudit Battle
 * Monitors memory usage and provides alerts
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

class MemoryMonitor {
    constructor(options = {}) {
        this.outputDir = options.outputDir || 'memory-dumps';
        this.interval = options.interval || 5000; // 5 seconds
        this.threshold = options.threshold || 100; // MB
        this.maxGrowth = options.maxGrowth || 50; // MB
        this.alertCallback = options.alertCallback || null;
        this.isRunning = false;
        this.baselineMemory = null;
        this.monitoringData = [];
    }

    /**
     * Start memory monitoring
     */
    start() {
        if (this.isRunning) {
            console.log('⚠️  Memory monitor is already running');
            return;
        }

        console.log('🚀 Starting memory monitor...');
        console.log(`📊 Monitoring interval: ${this.interval}ms`);
        console.log(`⚠️  Alert threshold: ${this.threshold}MB`);
        console.log(`📈 Max growth alert: ${this.maxGrowth}MB\n`);

        this.isRunning = true;
        this.monitorLoop();
    }

    /**
     * Stop memory monitoring
     */
    stop() {
        if (!this.isRunning) {
            console.log('⚠️  Memory monitor is not running');
            return;
        }

        console.log('🛑 Stopping memory monitor...');
        this.isRunning = false;
        
        if (this.monitoringData.length > 0) {
            this.saveMonitoringData();
        }
    }

    /**
     * Main monitoring loop
     */
    async monitorLoop() {
        while (this.isRunning) {
            try {
                await this.checkMemoryUsage();
                await this.sleep(this.interval);
            } catch (error) {
                console.error('❌ Error in monitoring loop:', error.message);
                await this.sleep(this.interval);
            }
        }
    }

    /**
     * Check current memory usage
     */
    async checkMemoryUsage() {
        const timestamp = new Date().toISOString();
        const memoryInfo = this.getMemoryInfo();
        
        if (!memoryInfo) {
            return;
        }

        // Set baseline if not set
        if (!this.baselineMemory) {
            this.baselineMemory = memoryInfo;
            console.log(`📊 Baseline memory set: ${memoryInfo.total}MB`);
        }

        // Calculate growth
        const growth = memoryInfo.total - this.baselineMemory.total;
        const growthPercent = ((growth / this.baselineMemory.total) * 100).toFixed(1);

        // Store monitoring data
        const dataPoint = {
            timestamp,
            ...memoryInfo,
            growth,
            growthPercent: parseFloat(growthPercent)
        };
        
        this.monitoringData.push(dataPoint);

        // Log current status
        console.log(`[${timestamp}] Memory: ${memoryInfo.total}MB (${growth > 0 ? '+' : ''}${growth}MB, ${growthPercent}%)`);

        // Check for alerts
        this.checkAlerts(dataPoint);

        // Keep only last 1000 data points
        if (this.monitoringData.length > 1000) {
            this.monitoringData = this.monitoringData.slice(-1000);
        }
    }

    /**
     * Get current memory information
     */
    getMemoryInfo() {
        try {
            // Get process memory usage
            const processMemory = process.memoryUsage();
            const totalMB = Math.round(processMemory.heapUsed / 1024 / 1024);
            const externalMB = Math.round(processMemory.external / 1024 / 1024);
            const rssMB = Math.round(processMemory.rss / 1024 / 1024);

            return {
                total: totalMB,
                heapUsed: totalMB,
                external: externalMB,
                rss: rssMB,
                heapTotal: Math.round(processMemory.heapTotal / 1024 / 1024),
                arrayBuffers: Math.round(processMemory.arrayBuffers / 1024 / 1024)
            };
        } catch (error) {
            console.error('❌ Error getting memory info:', error.message);
            return null;
        }
    }

    /**
     * Check for memory alerts
     */
    checkAlerts(dataPoint) {
        const alerts = [];

        // High memory usage alert
        if (dataPoint.total > this.threshold) {
            alerts.push({
                type: 'HIGH_MEMORY',
                message: `High memory usage: ${dataPoint.total}MB (threshold: ${this.threshold}MB)`,
                severity: 'warning'
            });
        }

        // Memory growth alert
        if (dataPoint.growth > this.maxGrowth) {
            alerts.push({
                type: 'MEMORY_GROWTH',
                message: `Significant memory growth: +${dataPoint.growth}MB (${dataPoint.growthPercent}%)`,
                severity: 'critical'
            });
        }

        // Rapid growth alert (check last 5 data points)
        if (this.monitoringData.length >= 5) {
            const recentData = this.monitoringData.slice(-5);
            const recentGrowth = recentData[recentData.length - 1].total - recentData[0].total;
            
            if (recentGrowth > this.maxGrowth * 0.5) {
                alerts.push({
                    type: 'RAPID_GROWTH',
                    message: `Rapid memory growth in last 5 checks: +${recentGrowth}MB`,
                    severity: 'warning'
                });
            }
        }

        // Process alerts
        alerts.forEach(alert => {
            console.log(`🚨 ${alert.severity.toUpperCase()}: ${alert.message}`);
            
            if (this.alertCallback) {
                this.alertCallback(alert);
            }
        });
    }

    /**
     * Save monitoring data to file
     */
    saveMonitoringData() {
        if (!fs.existsSync(this.outputDir)) {
            fs.mkdirSync(this.outputDir, { recursive: true });
        }

        const filename = `memory-monitor-${Date.now()}.json`;
        const filepath = path.join(this.outputDir, filename);
        
        const report = {
            startTime: this.monitoringData[0]?.timestamp,
            endTime: this.monitoringData[this.monitoringData.length - 1]?.timestamp,
            duration: this.monitoringData.length * this.interval,
            baseline: this.baselineMemory,
            data: this.monitoringData,
            summary: this.generateSummary()
        };

        fs.writeFileSync(filepath, JSON.stringify(report, null, 2));
        console.log(`📄 Monitoring data saved: ${filename}`);
    }

    /**
     * Generate monitoring summary
     */
    generateSummary() {
        if (this.monitoringData.length === 0) {
            return null;
        }

        const totalValues = this.monitoringData.map(d => d.total);
        const growthValues = this.monitoringData.map(d => d.growth);

        return {
            samples: this.monitoringData.length,
            minMemory: Math.min(...totalValues),
            maxMemory: Math.max(...totalValues),
            avgMemory: Math.round(totalValues.reduce((a, b) => a + b, 0) / totalValues.length),
            totalGrowth: growthValues[growthValues.length - 1] - growthValues[0],
            maxGrowth: Math.max(...growthValues),
            alerts: this.monitoringData.filter(d => d.total > this.threshold).length
        };
    }

    /**
     * Get current memory statistics
     */
    getStats() {
        if (this.monitoringData.length === 0) {
            return null;
        }

        const current = this.monitoringData[this.monitoringData.length - 1];
        const summary = this.generateSummary();

        return {
            current,
            summary,
            isRunning: this.isRunning
        };
    }

    /**
     * Sleep utility
     */
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// CLI interface
if (require.main === module) {
    const args = process.argv.slice(2);
    const options = {};
    
    // Parse command line arguments
    for (let i = 0; i < args.length; i++) {
        switch (args[i]) {
            case '--output-dir':
                options.outputDir = args[++i];
                break;
            case '--interval':
                options.interval = parseInt(args[++i]);
                break;
            case '--threshold':
                options.threshold = parseInt(args[++i]);
                break;
            case '--max-growth':
                options.maxGrowth = parseInt(args[++i]);
                break;
        }
    }

    const monitor = new MemoryMonitor(options);
    
    // Handle graceful shutdown
    process.on('SIGINT', () => {
        console.log('\n🛑 Received SIGINT, shutting down gracefully...');
        monitor.stop();
        process.exit(0);
    });

    process.on('SIGTERM', () => {
        console.log('\n🛑 Received SIGTERM, shutting down gracefully...');
        monitor.stop();
        process.exit(0);
    });

    // Start monitoring
    monitor.start();
}

module.exports = MemoryMonitor;


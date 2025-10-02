#!/usr/bin/env node

/**
 * Memory Analysis Tool for Erudit Battle
 * Analyzes heap snapshots and provides memory leak detection
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

class MemoryAnalyzer {
    constructor(options = {}) {
        this.outputDir = options.outputDir || 'memory-dumps';
        this.threshold = options.threshold || 10; // MB
        this.verbose = options.verbose || false;
    }

    /**
     * Analyze heap snapshots and detect potential memory leaks
     */
    async analyzeHeapSnapshots() {
        console.log('🔍 Analyzing heap snapshots...\n');
        
        const heapFiles = this.getHeapSnapshotFiles();
        if (heapFiles.length === 0) {
            console.log('❌ No heap snapshot files found');
            return;
        }

        console.log(`📊 Found ${heapFiles.length} heap snapshot(s):`);
        heapFiles.forEach((file, index) => {
            const stats = fs.statSync(file);
            const sizeMB = (stats.size / 1024 / 1024).toFixed(2);
            console.log(`  ${index + 1}. ${path.basename(file)} (${sizeMB} MB)`);
        });

        if (heapFiles.length >= 2) {
            await this.compareSnapshots(heapFiles);
        }

        await this.analyzeIndividualSnapshots(heapFiles);
    }

    /**
     * Get all heap snapshot files
     */
    getHeapSnapshotFiles() {
        if (!fs.existsSync(this.outputDir)) {
            return [];
        }

        return fs.readdirSync(this.outputDir)
            .filter(file => file.endsWith('.heapsnapshot'))
            .map(file => path.join(this.outputDir, file))
            .sort((a, b) => fs.statSync(a).mtime - fs.statSync(b).mtime);
    }

    /**
     * Compare two heap snapshots
     */
    async compareSnapshots(heapFiles) {
        console.log('\n🔄 Comparing heap snapshots...');
        
        const before = heapFiles[0];
        const after = heapFiles[heapFiles.length - 1];
        
        const beforeSize = fs.statSync(before).size;
        const afterSize = fs.statSync(after).size;
        const diff = afterSize - beforeSize;
        const diffMB = (diff / 1024 / 1024).toFixed(2);
        
        console.log(`📈 Memory growth: ${diffMB} MB`);
        
        if (diff > this.threshold * 1024 * 1024) {
            console.log(`⚠️  Potential memory leak detected! Growth exceeds ${this.threshold} MB threshold`);
        } else {
            console.log(`✅ Memory growth within acceptable limits`);
        }
    }

    /**
     * Analyze individual heap snapshots
     */
    async analyzeIndividualSnapshots(heapFiles) {
        console.log('\n📋 Individual snapshot analysis:');
        
        for (const file of heapFiles) {
            const stats = fs.statSync(file);
            const sizeMB = (stats.size / 1024 / 1024).toFixed(2);
            const filename = path.basename(file);
            
            console.log(`\n📄 ${filename}:`);
            console.log(`   Size: ${sizeMB} MB`);
            console.log(`   Created: ${stats.mtime.toISOString()}`);
            
            // Basic analysis of heap snapshot structure
            try {
                const content = fs.readFileSync(file, 'utf8');
                const lines = content.split('\n');
                
                // Look for common memory leak patterns
                const suspiciousPatterns = [
                    'Array',
                    'Object',
                    'Function',
                    'Closure',
                    'String',
                    'RegExp'
                ];
                
                const patternCounts = {};
                suspiciousPatterns.forEach(pattern => {
                    const count = (content.match(new RegExp(pattern, 'g')) || []).length;
                    patternCounts[pattern] = count;
                });
                
                console.log(`   Object types:`);
                Object.entries(patternCounts).forEach(([type, count]) => {
                    if (count > 1000) {
                        console.log(`     ${type}: ${count} (⚠️  high)`);
                    } else {
                        console.log(`     ${type}: ${count}`);
                    }
                });
                
            } catch (error) {
                console.log(`   ❌ Error analyzing file: ${error.message}`);
            }
        }
    }

    /**
     * Analyze memory logs
     */
    analyzeMemoryLogs() {
        console.log('\n📊 Analyzing memory logs...\n');
        
        const logFiles = this.getMemoryLogFiles();
        if (logFiles.length === 0) {
            console.log('❌ No memory log files found');
            return;
        }

        logFiles.forEach(file => {
            console.log(`📄 ${path.basename(file)}:`);
            this.analyzeMemoryLog(file);
        });
    }

    /**
     * Get memory log files
     */
    getMemoryLogFiles() {
        if (!fs.existsSync(this.outputDir)) {
            return [];
        }

        return fs.readdirSync(this.outputDir)
            .filter(file => file.endsWith('.log'))
            .map(file => path.join(this.outputDir, file))
            .sort((a, b) => fs.statSync(a).mtime - fs.statSync(b).mtime);
    }

    /**
     * Analyze a single memory log file
     */
    analyzeMemoryLog(file) {
        try {
            const content = fs.readFileSync(file, 'utf8');
            const lines = content.split('\n').filter(line => line.trim());
            
            if (lines.length === 0) {
                console.log('   Empty log file');
                return;
            }

            // Extract memory values
            const memoryValues = lines
                .map(line => {
                    const match = line.match(/Memory: ([\d.]+) MB/);
                    return match ? parseFloat(match[1]) : null;
                })
                .filter(val => val !== null);

            if (memoryValues.length === 0) {
                console.log('   No memory data found');
                return;
            }

            const min = Math.min(...memoryValues);
            const max = Math.max(...memoryValues);
            const avg = memoryValues.reduce((a, b) => a + b, 0) / memoryValues.length;
            const growth = max - min;

            console.log(`   Samples: ${memoryValues.length}`);
            console.log(`   Min: ${min.toFixed(2)} MB`);
            console.log(`   Max: ${max.toFixed(2)} MB`);
            console.log(`   Avg: ${avg.toFixed(2)} MB`);
            console.log(`   Growth: ${growth.toFixed(2)} MB`);

            if (growth > this.threshold) {
                console.log(`   ⚠️  Significant memory growth detected!`);
            } else {
                console.log(`   ✅ Memory usage stable`);
            }

        } catch (error) {
            console.log(`   ❌ Error analyzing log: ${error.message}`);
        }
    }

    /**
     * Generate comprehensive memory report
     */
    async generateReport() {
        console.log('📋 Generating comprehensive memory report...\n');
        
        const report = {
            timestamp: new Date().toISOString(),
            heapSnapshots: this.getHeapSnapshotFiles().map(file => ({
                filename: path.basename(file),
                size: fs.statSync(file).size,
                created: fs.statSync(file).mtime.toISOString()
            })),
            memoryLogs: this.getMemoryLogFiles().map(file => ({
                filename: path.basename(file),
                created: fs.statSync(file).mtime.toISOString()
            })),
            analysis: {}
        };

        // Analyze memory logs
        const logFiles = this.getMemoryLogFiles();
        report.analysis.memoryTrends = {};
        
        logFiles.forEach(file => {
            const filename = path.basename(file);
            try {
                const content = fs.readFileSync(file, 'utf8');
                const lines = content.split('\n').filter(line => line.trim());
                const memoryValues = lines
                    .map(line => {
                        const match = line.match(/Memory: ([\d.]+) MB/);
                        return match ? parseFloat(match[1]) : null;
                    })
                    .filter(val => val !== null);

                if (memoryValues.length > 0) {
                    report.analysis.memoryTrends[filename] = {
                        samples: memoryValues.length,
                        min: Math.min(...memoryValues),
                        max: Math.max(...memoryValues),
                        avg: memoryValues.reduce((a, b) => a + b, 0) / memoryValues.length,
                        growth: Math.max(...memoryValues) - Math.min(...memoryValues)
                    };
                }
            } catch (error) {
                report.analysis.memoryTrends[filename] = { error: error.message };
            }
        });

        // Save report
        const reportFile = path.join(this.outputDir, `memory-report-${Date.now()}.json`);
        fs.writeFileSync(reportFile, JSON.stringify(report, null, 2));
        
        console.log(`📄 Report saved: ${reportFile}`);
        return report;
    }

    /**
     * Clean up old files
     */
    cleanup(daysOld = 7) {
        console.log(`🧹 Cleaning up files older than ${daysOld} days...\n`);
        
        const cutoffTime = Date.now() - (daysOld * 24 * 60 * 60 * 1000);
        let cleanedCount = 0;

        if (fs.existsSync(this.outputDir)) {
            const files = fs.readdirSync(this.outputDir);
            
            files.forEach(file => {
                const filePath = path.join(this.outputDir, file);
                const stats = fs.statSync(filePath);
                
                if (stats.mtime.getTime() < cutoffTime) {
                    fs.unlinkSync(filePath);
                    console.log(`🗑️  Removed: ${file}`);
                    cleanedCount++;
                }
            });
        }

        console.log(`✅ Cleaned up ${cleanedCount} files`);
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
            case '--threshold':
                options.threshold = parseInt(args[++i]);
                break;
            case '--verbose':
                options.verbose = true;
                break;
            case '--cleanup':
                const days = parseInt(args[++i]) || 7;
                new MemoryAnalyzer(options).cleanup(days);
                process.exit(0);
                break;
        }
    }

    const analyzer = new MemoryAnalyzer(options);
    
    (async () => {
        await analyzer.analyzeHeapSnapshots();
        analyzer.analyzeMemoryLogs();
        await analyzer.generateReport();
    })().catch(console.error);
}

module.exports = MemoryAnalyzer;


#!/usr/bin/env node

/**
 * Test script for memory profiling
 * Simulates memory usage patterns to test profiling tools
 */

const fs = require('fs');
const path = require('path');

class MemoryTestSimulator {
    constructor() {
        this.data = [];
        this.timers = [];
        this.eventListeners = [];
        this.memoryLeakData = [];
    }

    /**
     * Simulate normal memory usage
     */
    simulateNormalUsage() {
        console.log('🔄 Simulating normal memory usage...');
        
        // Create and destroy objects normally
        for (let i = 0; i < 1000; i++) {
            const obj = {
                id: i,
                data: new Array(100).fill(Math.random()),
                timestamp: Date.now()
            };
            
            // Use object briefly
            const result = obj.data.reduce((a, b) => a + b, 0);
            
            // Object goes out of scope and gets garbage collected
        }
    }

    /**
     * Simulate memory leak - accumulating data
     */
    simulateMemoryLeak() {
        console.log('⚠️  Simulating memory leak (accumulating data)...');
        
        // This data will accumulate and not be garbage collected
        for (let i = 0; i < 100; i++) {
            this.memoryLeakData.push({
                id: i,
                largeArray: new Array(10000).fill(Math.random()),
                timestamp: Date.now(),
                // Circular reference to prevent GC
                self: null
            });
            
            // Create circular reference
            this.memoryLeakData[i].self = this.memoryLeakData[i];
        }
    }

    /**
     * Simulate memory leak - timers
     */
    simulateTimerLeak() {
        console.log('⚠️  Simulating timer leak...');
        
        // Create timers that don't get cleared
        for (let i = 0; i < 50; i++) {
            const timer = setInterval(() => {
                const data = new Array(1000).fill(Math.random());
                // Data is created but not stored, should be GC'd
            }, 100);
            
            // Don't store timer reference, so it can't be cleared
        }
    }

    /**
     * Simulate memory leak - event listeners
     */
    simulateEventListenerLeak() {
        console.log('⚠️  Simulating event listener leak...');
        
        // Create event listeners that don't get removed
        const EventEmitter = require('events');
        const emitter = new EventEmitter();
        
        for (let i = 0; i < 100; i++) {
            emitter.on('test', (data) => {
                // Create data in event handler
                const result = new Array(1000).fill(Math.random());
            });
        }
        
        // Emit events to trigger handlers
        for (let i = 0; i < 10; i++) {
            emitter.emit('test', { id: i });
        }
    }

    /**
     * Simulate memory leak - DOM references (in browser context)
     */
    simulateDOMLeak() {
        console.log('⚠️  Simulating DOM reference leak...');
        
        // Simulate DOM elements being held in memory
        for (let i = 0; i < 100; i++) {
            this.data.push({
                type: 'DOMElement',
                id: `element-${i}`,
                children: new Array(10).fill(null).map((_, j) => ({
                    id: `child-${i}-${j}`,
                    data: new Array(100).fill(Math.random())
                })),
                // Reference to parent (circular reference)
                parent: null
            });
            
            // Create circular references
            if (i > 0) {
                this.data[i].parent = this.data[i - 1];
            }
        }
    }

    /**
     * Simulate memory leak - closures
     */
    simulateClosureLeak() {
        console.log('⚠️  Simulating closure leak...');
        
        // Create closures that hold references to large objects
        for (let i = 0; i < 50; i++) {
            const largeObject = new Array(10000).fill(Math.random());
            
            // Create closure that holds reference to largeObject
            const closure = (function(obj) {
                return function() {
                    // This closure holds a reference to obj
                    return obj.length;
                };
            })(largeObject);
            
            // Store closure reference
            this.eventListeners.push(closure);
        }
    }

    /**
     * Simulate memory leak - file handles
     */
    simulateFileHandleLeak() {
        console.log('⚠️  Simulating file handle leak...');
        
        // Create file handles that don't get closed
        for (let i = 0; i < 20; i++) {
            const filename = `temp-${i}-${Date.now()}.txt`;
            const data = new Array(1000).fill(Math.random()).join('\n');
            
            try {
                fs.writeFileSync(filename, data);
                // Don't close file handle explicitly
            } catch (error) {
                console.log(`Error creating file ${filename}: ${error.message}`);
            }
        }
    }

    /**
     * Run all memory leak simulations
     */
    runAllSimulations() {
        console.log('🚀 Starting memory leak simulations...\n');
        
        // Normal usage first
        this.simulateNormalUsage();
        
        // Wait a bit
        setTimeout(() => {
            this.simulateMemoryLeak();
        }, 1000);
        
        setTimeout(() => {
            this.simulateTimerLeak();
        }, 2000);
        
        setTimeout(() => {
            this.simulateEventListenerLeak();
        }, 3000);
        
        setTimeout(() => {
            this.simulateDOMLeak();
        }, 4000);
        
        setTimeout(() => {
            this.simulateClosureLeak();
        }, 5000);
        
        setTimeout(() => {
            this.simulateFileHandleLeak();
        }, 6000);
        
        // Log memory usage periodically
        setInterval(() => {
            const memUsage = process.memoryUsage();
            console.log(`📊 Memory usage: ${Math.round(memUsage.heapUsed / 1024 / 1024)}MB`);
        }, 5000);
    }

    /**
     * Clean up resources
     */
    cleanup() {
        console.log('🧹 Cleaning up resources...');
        
        // Clear timers
        this.timers.forEach(timer => clearInterval(timer));
        this.timers = [];
        
        // Clear data arrays
        this.data = [];
        this.memoryLeakData = [];
        this.eventListeners = [];
        
        // Force garbage collection if available
        if (global.gc) {
            global.gc();
            console.log('🗑️  Forced garbage collection');
        }
        
        console.log('✅ Cleanup completed');
    }

    /**
     * Get current memory statistics
     */
    getMemoryStats() {
        const memUsage = process.memoryUsage();
        return {
            rss: Math.round(memUsage.rss / 1024 / 1024),
            heapTotal: Math.round(memUsage.heapTotal / 1024 / 1024),
            heapUsed: Math.round(memUsage.heapUsed / 1024 / 1024),
            external: Math.round(memUsage.external / 1024 / 1024),
            arrayBuffers: Math.round(memUsage.arrayBuffers / 1024 / 1024)
        };
    }
}

// CLI interface
if (require.main === module) {
    const args = process.argv.slice(2);
    const simulator = new MemoryTestSimulator();
    
    console.log('🧪 Memory Profiling Test Simulator');
    console.log('=====================================\n');
    
    // Show initial memory usage
    console.log('📊 Initial memory usage:');
    console.log(simulator.getMemoryStats());
    console.log('');
    
    if (args.includes('--leak')) {
        // Run memory leak simulations
        simulator.runAllSimulations();
        
        // Clean up after 30 seconds
        setTimeout(() => {
            simulator.cleanup();
            console.log('\n📊 Final memory usage:');
            console.log(simulator.getMemoryStats());
            process.exit(0);
        }, 30000);
        
    } else if (args.includes('--normal')) {
        // Run normal usage simulation
        simulator.simulateNormalUsage();
        console.log('\n📊 Memory usage after normal simulation:');
        console.log(simulator.getMemoryStats());
        
    } else {
        // Show help
        console.log('Usage:');
        console.log('  node test-memory-profiling.js --leak   # Simulate memory leaks');
        console.log('  node test-memory-profiling.js --normal # Simulate normal usage');
        console.log('');
        console.log('This script helps test memory profiling tools by simulating');
        console.log('various memory usage patterns and leaks.');
    }
}

module.exports = MemoryTestSimulator;


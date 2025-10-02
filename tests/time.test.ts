import { describe, it, expect, beforeEach } from 'vitest';
import {
  nowMs,
  clamp,
  setServerTimeOffset,
  getServerTime,
  addSyncSample,
  getTimeDrift,
  needsResync,
  isTimeSyncStable,
  getSyncQuality,
  resetTimeState
} from './time-utils-test';

describe('time utilities', () => {
  describe('nowMs', () => {
    it('should return current timestamp', () => {
      const before = Date.now();
      const result = nowMs();
      const after = Date.now();
      
      expect(result).toBeGreaterThanOrEqual(before);
      expect(result).toBeLessThanOrEqual(after);
    });
  });

  describe('clamp', () => {
    it('should return value when within bounds', () => {
      expect(clamp(5, 0, 10)).toBe(5);
      expect(clamp(0, 0, 10)).toBe(0);
      expect(clamp(10, 0, 10)).toBe(10);
    });

    it('should return min when value is below minimum', () => {
      expect(clamp(-5, 0, 10)).toBe(0);
      expect(clamp(5, 10, 20)).toBe(10);
    });

    it('should return max when value is above maximum', () => {
      expect(clamp(15, 0, 10)).toBe(10);
      expect(clamp(25, 10, 20)).toBe(20);
    });

    it('should handle edge cases', () => {
      expect(clamp(5, 5, 5)).toBe(5); // min === max
      expect(clamp(0, 5, 5)).toBe(5); // value < min === max
      expect(clamp(10, 5, 5)).toBe(5); // value > max === min
    });
  });

  describe('server time synchronization', () => {
    beforeEach(() => {
      // Reset state before each test
      resetTimeState();
    });

    describe('setServerTimeOffset', () => {
      it('should set the server time offset', () => {
        setServerTimeOffset(100);
        expect(getServerTime() - Date.now()).toBe(100);
      });

      it('should update last sync time', () => {
        const before = Date.now();
        setServerTimeOffset(50);
        const after = Date.now();
        
        // The offset should be set and getServerTime should reflect it
        expect(getServerTime() - Date.now()).toBe(50);
      });

      it('should handle negative offsets', () => {
        setServerTimeOffset(-100);
        expect(getServerTime() - Date.now()).toBe(-100);
      });

      it('should handle zero offset', () => {
        setServerTimeOffset(0);
        expect(getServerTime() - Date.now()).toBe(0);
      });
    });

    describe('getServerTime', () => {
      it('should return current time plus offset', () => {
        setServerTimeOffset(100);
        const clientTime = Date.now();
        const serverTime = getServerTime();
        
        expect(serverTime - clientTime).toBe(100);
      });

      it('should reflect offset changes', () => {
        setServerTimeOffset(50);
        const time1 = getServerTime();
        
        setServerTimeOffset(100);
        const time2 = getServerTime();
        
        expect(time2 - time1).toBe(50);
      });
    });

    describe('addSyncSample', () => {
      it('should add sync sample and update offset with median', () => {
        // Add samples that should result in median of 50
        addSyncSample(30);
        addSyncSample(50);
        addSyncSample(70);
        
        // The offset should be set to the median (50)
        expect(getServerTime() - Date.now()).toBe(50);
      });

      it('should handle odd number of samples', () => {
        addSyncSample(10);
        addSyncSample(20);
        addSyncSample(30);
        
        // Median of [10, 20, 30] is 20
        expect(getServerTime() - Date.now()).toBe(20);
      });

      it('should handle even number of samples', () => {
        addSyncSample(10);
        addSyncSample(20);
        addSyncSample(30);
        addSyncSample(40);
        
        // Median of [10, 20, 30, 40] is (20 + 30) / 2 = 25
        expect(getServerTime() - Date.now()).toBe(25);
      });

      it('should maintain maximum sample limit', () => {
        // Add more than MAX_SYNC_SAMPLES (10) samples
        for (let i = 0; i < 15; i++) {
          addSyncSample(i * 10);
        }
        
        // Should only keep the last 10 samples
        // Last 10 samples: [50, 60, 70, 80, 90, 100, 110, 120, 130, 140]
        // Median: (90 + 100) / 2 = 95
        expect(getServerTime() - Date.now()).toBe(95);
      });

      it('should handle single sample', () => {
        addSyncSample(42);
        expect(getServerTime() - Date.now()).toBe(42);
      });

      it('should handle duplicate samples', () => {
        addSyncSample(50);
        addSyncSample(50);
        addSyncSample(50);
        
        expect(getServerTime() - Date.now()).toBe(50);
      });
    });

    describe('getTimeDrift', () => {
      it('should return absolute value of offset', () => {
        setServerTimeOffset(100);
        expect(getTimeDrift()).toBe(100);
        
        setServerTimeOffset(-50);
        expect(getTimeDrift()).toBe(50);
        
        setServerTimeOffset(0);
        expect(getTimeDrift()).toBe(0);
      });
    });

    describe('needsResync', () => {
      it('should return true when less than 3 samples', () => {
        expect(needsResync()).toBe(true);
        
        addSyncSample(10);
        expect(needsResync()).toBe(true);
        
        addSyncSample(20);
        expect(needsResync()).toBe(true);
      });

      it('should return false when drift is within tolerance', () => {
        addSyncSample(10);
        addSyncSample(15);
        addSyncSample(20);
        
        expect(needsResync()).toBe(false);
      });

      it('should return true when recent average drift exceeds 60ms', () => {
        addSyncSample(10);
        addSyncSample(20);
        addSyncSample(30);
        addSyncSample(100); // This should trigger resync
        
        // The median of [20, 30, 100] is 30, which is < 60, so needsResync returns false
        // Let's test with higher values
        addSyncSample(200);
        addSyncSample(300);
        
        expect(needsResync()).toBe(true);
      });

      it('should only consider last 3 samples', () => {
        addSyncSample(10);
        addSyncSample(20);
        addSyncSample(30);
        addSyncSample(40);
        addSyncSample(50);
        addSyncSample(60);
        addSyncSample(70);
        addSyncSample(80);
        addSyncSample(90);
        addSyncSample(100); // Only this and 2 previous should matter
        
        expect(needsResync()).toBe(true);
      });
    });

    describe('isTimeSyncStable', () => {
      it('should return false when less than 3 samples', () => {
        expect(isTimeSyncStable()).toBe(false);
        
        addSyncSample(10);
        expect(isTimeSyncStable()).toBe(false);
        
        addSyncSample(20);
        expect(isTimeSyncStable()).toBe(false);
      });

      it('should return true when variance is low', () => {
        addSyncSample(10);
        addSyncSample(12);
        addSyncSample(14);
        
        expect(isTimeSyncStable()).toBe(true);
      });

      it('should return false when variance is high', () => {
        addSyncSample(10);
        addSyncSample(50);
        addSyncSample(100);
        
        expect(isTimeSyncStable()).toBe(false);
      });

      it('should only consider last 3 samples for variance', () => {
        // Add many samples with low variance
        for (let i = 0; i < 8; i++) {
          addSyncSample(10 + i);
        }
        
        // Add high variance samples
        addSyncSample(100);
        addSyncSample(200);
        addSyncSample(300);
        
        expect(isTimeSyncStable()).toBe(false);
      });
    });

    describe('getSyncQuality', () => {
      it('should return poor when less than 3 samples', () => {
        expect(getSyncQuality()).toBe('poor');
        
        addSyncSample(10);
        expect(getSyncQuality()).toBe('poor');
        
        addSyncSample(20);
        expect(getSyncQuality()).toBe('poor');
      });

      it('should return excellent when drift < 20ms', () => {
        addSyncSample(5);
        addSyncSample(10);
        addSyncSample(15);
        
        expect(getSyncQuality()).toBe('excellent');
      });

      it('should return good when drift < 60ms but >= 20ms', () => {
        addSyncSample(25);
        addSyncSample(30);
        addSyncSample(35);
        
        expect(getSyncQuality()).toBe('good');
      });

      it('should return poor when drift >= 60ms', () => {
        addSyncSample(70);
        addSyncSample(80);
        addSyncSample(90);
        
        expect(getSyncQuality()).toBe('poor');
      });

      it('should handle negative drift', () => {
        addSyncSample(-5);
        addSyncSample(-10);
        addSyncSample(-15);
        
        expect(getSyncQuality()).toBe('excellent'); // |drift| = 15 < 20
      });
    });

    describe('fast-resync functionality', () => {
      it('should detect when resync is needed after connection issues', () => {
        // Start with good sync
        addSyncSample(10);
        addSyncSample(12);
        addSyncSample(14);
        expect(needsResync()).toBe(false);
        expect(isTimeSyncStable()).toBe(true);
        
        // Simulate connection issues with high drift
        addSyncSample(200);
        addSyncSample(300);
        addSyncSample(400);
        
        expect(needsResync()).toBe(true);
        expect(isTimeSyncStable()).toBe(false);
        expect(getSyncQuality()).toBe('poor');
      });

      it('should recover from poor sync quality', () => {
        // Start with poor sync
        addSyncSample(100);
        addSyncSample(200);
        addSyncSample(300);
        expect(getSyncQuality()).toBe('poor');
        
        // Add enough good samples to shift the median to excellent range
        addSyncSample(10);
        addSyncSample(15);
        addSyncSample(20);
        addSyncSample(5);
        addSyncSample(8);
        addSyncSample(12);
        addSyncSample(3);
        addSyncSample(7);
        addSyncSample(9);
        addSyncSample(6);
        
        // Now the median should be around 8-9, which is < 20, so excellent
        expect(getSyncQuality()).toBe('excellent');
        expect(needsResync()).toBe(false);
        expect(isTimeSyncStable()).toBe(true);
      });

      it('should handle rapid sync changes', () => {
        // Rapid changes should be handled gracefully
        for (let i = 0; i < 20; i++) {
          addSyncSample(i * 10);
        }
        
        // Should still function correctly with many samples
        expect(getTimeDrift()).toBeGreaterThanOrEqual(0);
        expect(typeof needsResync()).toBe('boolean');
        expect(typeof isTimeSyncStable()).toBe('boolean');
        expect(['poor', 'good', 'excellent']).toContain(getSyncQuality());
      });
    });

    describe('edge cases and error handling', () => {
      it('should handle extreme offset values', () => {
        addSyncSample(Number.MAX_SAFE_INTEGER);
        addSyncSample(Number.MIN_SAFE_INTEGER);
        addSyncSample(0);
        
        // Should not crash and should return valid values
        expect(getTimeDrift()).toBeGreaterThanOrEqual(0);
        expect(typeof needsResync()).toBe('boolean');
        expect(typeof isTimeSyncStable()).toBe('boolean');
      });

      it('should handle NaN and Infinity values gracefully', () => {
        addSyncSample(NaN);
        addSyncSample(Infinity);
        addSyncSample(-Infinity);
        addSyncSample(10);
        
        // Should not crash and should handle invalid values
        expect(getTimeDrift()).toBeGreaterThanOrEqual(0);
        expect(typeof needsResync()).toBe('boolean');
      });

      it('should maintain sample limit correctly', () => {
        // Add more than MAX_SYNC_SAMPLES samples
        for (let i = 0; i < 20; i++) {
          addSyncSample(i);
        }
        
        // Should only keep the last 10 samples
        // The median of the last 10 samples [10, 11, 12, 13, 14, 15, 16, 17, 18, 19]
        // should be (14 + 15) / 2 = 14.5
        expect(getServerTime() - Date.now()).toBe(14.5);
      });

      it('should handle empty sync samples array', () => {
        resetTimeState();
        
        expect(needsResync()).toBe(true);
        expect(isTimeSyncStable()).toBe(false);
        expect(getSyncQuality()).toBe('poor');
        expect(getTimeDrift()).toBe(0);
      });

      it('should handle single sync sample', () => {
        resetTimeState();
        addSyncSample(42);
        
        expect(needsResync()).toBe(true);
        expect(isTimeSyncStable()).toBe(false);
        expect(getSyncQuality()).toBe('poor');
        expect(getServerTime() - Date.now()).toBe(42);
      });

      it('should handle two sync samples', () => {
        resetTimeState();
        addSyncSample(10);
        addSyncSample(20);
        
        expect(needsResync()).toBe(true);
        expect(isTimeSyncStable()).toBe(false);
        expect(getSyncQuality()).toBe('poor');
        expect(getServerTime() - Date.now()).toBe(15); // Median of [10, 20]
      });
    });

    describe('mathematical properties and consistency', () => {
      it('should maintain consistent median calculation', () => {
        resetTimeState();
        
        // Test odd number of samples
        addSyncSample(10);
        addSyncSample(20);
        addSyncSample(30);
        expect(getServerTime() - Date.now()).toBe(20); // Median of [10, 20, 30]
        
        // Test even number of samples
        addSyncSample(40);
        expect(getServerTime() - Date.now()).toBe(25); // Median of [10, 20, 30, 40] = (20 + 30) / 2
      });

      it('should handle duplicate values correctly', () => {
        resetTimeState();
        
        addSyncSample(50);
        addSyncSample(50);
        addSyncSample(50);
        
        expect(getServerTime() - Date.now()).toBe(50);
        expect(needsResync()).toBe(false);
        expect(isTimeSyncStable()).toBe(true);
      });

      it('should maintain time drift consistency', () => {
        resetTimeState();
        
        addSyncSample(100);
        expect(getTimeDrift()).toBe(100);
        
        addSyncSample(-50);
        // Median of [100, -50] sorted is [-50, 100], median is (100 + (-50)) / 2 = 25
        // getTimeDrift returns Math.abs(serverTimeOffset), and serverTimeOffset is set to 25
        expect(getTimeDrift()).toBe(25);
      });

      it('should provide consistent sync quality assessment', () => {
        resetTimeState();
        
        // Test different quality levels
        const testCases = [
          { samples: [5, 10, 15], expected: 'excellent' },
          { samples: [25, 30, 35], expected: 'good' },
          { samples: [70, 80, 90], expected: 'poor' }
        ];
        
        testCases.forEach(({ samples, expected }) => {
          resetTimeState();
          samples.forEach(sample => addSyncSample(sample));
          expect(getSyncQuality()).toBe(expected);
        });
      });
    });
  });

});

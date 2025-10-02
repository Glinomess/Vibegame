import { describe, it, expect } from 'vitest';
import { haversineDistance, calculateGeoMapScore } from '../src/utils/geo';

describe('haversineDistance', () => {
  it('should calculate distance between two identical points as 0', () => {
    const distance = haversineDistance(0, 0, 0, 0);
    expect(distance).toBe(0);
  });

  it('should calculate distance between Moscow and St. Petersburg correctly', () => {
    // Moscow: 55.7558, 37.6176
    // St. Petersburg: 59.9311, 30.3609
    // Expected distance: ~632 km
    const distance = haversineDistance(55.7558, 37.6176, 59.9311, 30.3609);
    expect(distance).toBeCloseTo(632, 0);
  });

  it('should calculate distance between New York and Los Angeles correctly', () => {
    // New York: 40.7128, -74.0060
    // Los Angeles: 34.0522, -118.2437
    // Expected distance: ~3936 km
    const distance = haversineDistance(40.7128, -74.0060, 34.0522, -118.2437);
    expect(distance).toBeCloseTo(3936, 0);
  });

  it('should calculate distance between antipodal points correctly', () => {
    // North Pole and South Pole
    const distance = haversineDistance(90, 0, -90, 0);
    expect(distance).toBeCloseTo(20015, 0); // Half the Earth's circumference
  });

  it('should handle negative coordinates correctly', () => {
    // Sydney: -33.8688, 151.2093
    // Melbourne: -37.8136, 144.9631
    // Expected distance: ~713 km
    const distance = haversineDistance(-33.8688, 151.2093, -37.8136, 144.9631);
    expect(distance).toBeCloseTo(713, 0);
  });
});

describe('calculateGeoMapScore', () => {
  it('should return 15 points for distance <= 5km', () => {
    expect(calculateGeoMapScore(0, 100)).toBe(15);
    expect(calculateGeoMapScore(3, 100)).toBe(15);
    expect(calculateGeoMapScore(5, 100)).toBe(15);
  });

  it('should return 12 points for distance <= 25km', () => {
    expect(calculateGeoMapScore(6, 100)).toBe(12);
    expect(calculateGeoMapScore(15, 100)).toBe(12);
    expect(calculateGeoMapScore(25, 100)).toBe(12);
  });

  it('should return 9 points for distance <= 100km', () => {
    expect(calculateGeoMapScore(26, 100)).toBe(9);
    expect(calculateGeoMapScore(50, 100)).toBe(9);
    expect(calculateGeoMapScore(100, 100)).toBe(9);
  });

  it('should return 6 points for distance <= 300km', () => {
    expect(calculateGeoMapScore(101, 100)).toBe(6);
    expect(calculateGeoMapScore(200, 100)).toBe(6);
    expect(calculateGeoMapScore(300, 100)).toBe(6);
  });

  it('should return 3 points for distance <= 1000km', () => {
    expect(calculateGeoMapScore(301, 100)).toBe(3);
    expect(calculateGeoMapScore(500, 100)).toBe(3);
    expect(calculateGeoMapScore(1000, 100)).toBe(3);
  });

  it('should return 0 points for distance > 1000km', () => {
    expect(calculateGeoMapScore(1001, 100)).toBe(0);
    expect(calculateGeoMapScore(5000, 100)).toBe(0);
    expect(calculateGeoMapScore(10000, 100)).toBe(0);
  });

  it('should ignore tolerance parameter and use fixed thresholds', () => {
    // Test that tolerance doesn't affect scoring
    expect(calculateGeoMapScore(10, 1)).toBe(12); // 10km should give 12 points regardless of tolerance
    expect(calculateGeoMapScore(10, 100)).toBe(12);
    expect(calculateGeoMapScore(10, 1000)).toBe(12);
  });
});

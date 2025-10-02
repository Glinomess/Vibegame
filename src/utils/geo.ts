/**
 * Calculate the distance between two points on Earth using the Haversine formula
 * @param lat1 Latitude of first point in degrees
 * @param lng1 Longitude of first point in degrees
 * @param lat2 Latitude of second point in degrees
 * @param lng2 Longitude of second point in degrees
 * @returns Distance in kilometers
 */
export function haversineDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371; // Earth's radius in kilometers
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  
  return R * c;
}

/**
 * Convert degrees to radians
 */
function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180);
}

/**
 * Calculate score based on distance and tolerance
 * @param distanceKm Distance in kilometers
 * @param toleranceKm Tolerance in kilometers
 * @returns Score based on distance thresholds
 */
export function calculateGeoMapScore(distanceKm: number, _toleranceKm: number): number {
  // Score thresholds as specified in requirements
  if (distanceKm <= 5) return 15;
  if (distanceKm <= 25) return 12;
  if (distanceKm <= 100) return 9;
  if (distanceKm <= 300) return 6;
  if (distanceKm <= 1000) return 3;
  return 0;
}

/**
 * GeoMap payload interface
 */
export interface GeoMapPayload {
  answer: {
    lat: number;
    lng: number;
  };
  toleranceKm: number;
  prompt?: string;
  explanation?: string;
}


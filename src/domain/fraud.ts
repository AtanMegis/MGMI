export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const latDelta = radians(b.lat - a.lat);
  const lngDelta = radians(b.lng - a.lng);
  const value = Math.sin(latDelta / 2) ** 2
    + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(lngDelta / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

export function travelSpeedKmh(
  previous: { lat: number; lng: number; at: Date },
  current: { lat: number; lng: number; at: Date },
): number | null {
  const hours = (current.at.getTime() - previous.at.getTime()) / 3_600_000;
  if (hours <= 0) return null;
  return distanceKm(previous, current) / hours;
}

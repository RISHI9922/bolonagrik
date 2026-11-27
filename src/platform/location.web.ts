import type { LocationResult } from './location';

/** Returns exactly what the device reports, including its stated accuracy. */
export function readCurrentLocation(): Promise<LocationResult> {
  if (!window.isSecureContext || !navigator.geolocation) {
    return Promise.resolve({ ok: false, error: 'unsupported' });
  }
  return new Promise((resolve) => {
    // Some browsers never call back if the permission prompt is ignored.
    const timer = setTimeout(() => resolve({ ok: false, error: 'unavailable' }), 25_000);
    navigator.geolocation.getCurrentPosition(
      ({ coords, timestamp }) => {
        clearTimeout(timer);
        resolve({
          ok: true,
          coordinates: {
            latitude: coords.latitude,
            longitude: coords.longitude,
            accuracyMeters: coords.accuracy,
            capturedAt: new Date(timestamp).toISOString(),
          },
        });
      },
      (error) => {
        clearTimeout(timer);
        resolve({ ok: false, error: error.code === 1 ? 'denied' : 'unavailable' });
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    );
  });
}

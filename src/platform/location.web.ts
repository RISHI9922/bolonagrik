import type { Coordinates } from '@shared/complaint';

import type { LocationResult } from './location-logic';

export type { LocationError, LocationResult } from './location-logic';

/** The browser reads the position only when asked, and has no address lookup of its own. */
export const hasLocationPermission = async () => false;
export const describeLocation = async (_point: Coordinates): Promise<string | null> => null;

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

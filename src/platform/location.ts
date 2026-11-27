/** Native fallback: this prototype only reads GPS in the web build. */
import type { Coordinates } from '@shared/complaint';

export type LocationError = 'denied' | 'unavailable' | 'unsupported';
export type LocationResult =
  | { ok: true; coordinates: Coordinates }
  | { ok: false; error: LocationError };

export async function readCurrentLocation(): Promise<LocationResult> {
  return { ok: false, error: 'unsupported' };
}

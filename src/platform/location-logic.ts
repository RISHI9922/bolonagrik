/**
 * One reading of the phone's position, with every way it can fail. No native imports: the phone's
 * location functions are passed in. Nothing is ever estimated or invented here.
 */
import type { Coordinates } from '../../shared/complaint.ts';

export type LocationError =
  | 'denied'
  | 'blocked'
  | 'disabled'
  | 'timeout'
  | 'unavailable'
  | 'unsupported';
export type LocationResult =
  | { ok: true; coordinates: Coordinates }
  | { ok: false; error: LocationError };

export interface LocationProvider {
  servicesEnabled: () => Promise<boolean>;
  /** Asks the person if they have not decided yet. */
  requestPermission: () => Promise<{ granted: boolean; canAskAgain: boolean }>;
  /** A fresh reading, not a remembered one. */
  currentPosition: () => Promise<{
    coords: { latitude: number; longitude: number; accuracy: number | null };
    timestamp: number;
  }>;
  reverseGeocode: (point: { latitude: number; longitude: number }) => Promise<AddressParts[]>;
}

export interface AddressParts {
  formattedAddress?: string | null;
  name?: string | null;
  streetNumber?: string | null;
  street?: string | null;
  district?: string | null;
  city?: string | null;
  subregion?: string | null;
  region?: string | null;
  postalCode?: string | null;
}

export const READ_TIMEOUT_MS = 20_000;
export const ADDRESS_TIMEOUT_MS = 8_000;

const TIMED_OUT = Symbol('timed out');

function within<T>(work: Promise<T>, ms: number): Promise<T | typeof TIMED_OUT> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(TIMED_OUT), ms);
    work.then(
      (value) => (clearTimeout(timer), resolve(value)),
      (error) => (clearTimeout(timer), reject(error)),
    );
  });
}

export async function readPosition(
  provider: LocationProvider,
  timeoutMs = READ_TIMEOUT_MS,
): Promise<LocationResult> {
  try {
    const permission = await provider.requestPermission();
    if (!permission.granted) {
      return { ok: false, error: permission.canAskAgain ? 'denied' : 'blocked' };
    }
    if (!(await provider.servicesEnabled())) return { ok: false, error: 'disabled' };
    const reading = await within(provider.currentPosition(), timeoutMs);
    if (reading === TIMED_OUT) return { ok: false, error: 'timeout' };
    const { latitude, longitude, accuracy } = reading.coords;
    // A reading without a stated accuracy cannot be labelled honestly, so it is not used.
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      Math.abs(latitude) > 90 ||
      Math.abs(longitude) > 180 ||
      accuracy === null ||
      !Number.isFinite(accuracy) ||
      accuracy < 0
    ) {
      return { ok: false, error: 'unavailable' };
    }
    return {
      ok: true,
      coordinates: {
        latitude,
        longitude,
        accuracyMeters: accuracy,
        capturedAt: new Date(reading.timestamp).toISOString(),
      },
    };
  } catch (error) {
    // The phone refuses when its improved-accuracy question is declined.
    const code = (error as { code?: string } | null)?.code ?? '';
    return {
      ok: false,
      error: /SETTINGS|SERVICES|DISABLED/i.test(code) ? 'disabled' : 'unavailable',
    };
  }
}

/** The phone's address for a point, or null. Only the parts it returned are joined. */
export function formatAddress(parts: AddressParts | undefined): string | null {
  if (!parts) return null;
  if (parts.formattedAddress?.trim()) return parts.formattedAddress.trim();
  const street = [parts.streetNumber, parts.street].filter(Boolean).join(' ');
  const seen = new Set<string>();
  const text = [parts.name, street, parts.district, parts.city ?? parts.subregion, parts.region, parts.postalCode]
    .map((part) => part?.trim() ?? '')
    .filter((part) => part && !seen.has(part) && seen.add(part))
    .join(', ');
  return text || null;
}

export async function findAddress(
  provider: LocationProvider,
  point: { latitude: number; longitude: number },
  timeoutMs = ADDRESS_TIMEOUT_MS,
): Promise<string | null> {
  try {
    const found = await within(provider.reverseGeocode(point), timeoutMs);
    return found === TIMED_OUT ? null : formatAddress(found[0]);
  } catch {
    return null;
  }
}

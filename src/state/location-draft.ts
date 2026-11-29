/**
 * Puts a position read from the phone into the unsent report. The detected address only fills an
 * empty field, or one that still holds the previous detection; words the person typed are kept.
 */
import type { ComplaintLocation, Coordinates } from '../../shared/complaint.ts';
import { LIMITS } from '../../shared/complaint.ts';

export interface LocationDraft {
  location: ComplaintLocation;
  locationConfirmed: boolean;
  detectedAddress: string | null;
}

export function applyDetectedLocation<T extends LocationDraft>(
  draft: T,
  coordinates: Coordinates,
  address: string | null,
): T {
  const detected = address?.trim().slice(0, LIMITS.addressMax) || null;
  const typed = draft.location.addressText;
  const replaceable = !typed.trim() || typed === draft.detectedAddress;
  return {
    ...draft,
    // An address found for an earlier position does not stay behind.
    location: {
      ...draft.location,
      coordinates,
      addressText: replaceable ? (detected ?? '') : typed,
    },
    detectedAddress: detected,
    // Anything that changes has to be confirmed again.
    locationConfirmed: false,
  };
}

/**
 * The phone's location through expo-location. Foreground only: the position is read while the
 * person is on the location screen, never in the background. The web build has location.web.ts.
 */
import * as Location from 'expo-location';

import type { Coordinates } from '@shared/complaint';

import { findAddress, readPosition } from './location-logic';
import type { LocationProvider, LocationResult } from './location-logic';

export type { LocationError, LocationResult } from './location-logic';

const provider: LocationProvider = {
  servicesEnabled: () => Location.hasServicesEnabledAsync(),
  async requestPermission() {
    const answer = await Location.requestForegroundPermissionsAsync();
    return { granted: answer.granted, canAskAgain: answer.canAskAgain };
  },
  currentPosition: () => Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
  reverseGeocode: (point) => Location.reverseGeocodeAsync(point),
};

export const readCurrentLocation = (): Promise<LocationResult> => readPosition(provider);

/** True only when permission is already there, so that opening a screen never raises a prompt. */
export async function hasLocationPermission(): Promise<boolean> {
  try {
    return (await Location.getForegroundPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

export const describeLocation = (point: Coordinates) => findAddress(provider, point);

import { Redirect, router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { LIMITS } from '@shared/complaint';
import type { ComplaintLocation } from '@shared/complaint';

import { Button } from '@/components/Button';
import { Checkbox, Field } from '@/components/Form';
import { LocationCard } from '@/components/LocationCard';
import type { AddressState } from '@/components/LocationCard';
import { Screen } from '@/components/Screen';
import { Note } from '@/components/Surface';
import { features } from '@/platform/features';
import { describeLocation, hasLocationPermission, readCurrentLocation } from '@/platform/location';
import type { LocationError } from '@/platform/location';
import { useDraft } from '@/state/draft';
import { usePreferences } from '@/state/preferences';

export default function LocationScreen() {
  const { t } = usePreferences();
  const { draft, update, setPosition } = useDraft();
  const [locating, setLocating] = useState(false);
  const [address, setAddress] = useState<AddressState>('none');
  const [error, setError] = useState<LocationError | null>(null);
  /** A reading that arrives after the person has moved on is ignored. */
  const request = useRef(0);
  const busy = useRef(false);

  const locate = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    const mine = ++request.current;
    setLocating(true);
    setError(null);
    setAddress('none');
    const result = await readCurrentLocation();
    busy.current = false;
    if (mine !== request.current) return;
    setLocating(false);
    if (!result.ok) return setError(result.error);
    // The position is shown at once; its address follows if the phone can find one.
    setPosition(result.coordinates, null);
    if (!features.autoLocate) return;
    setAddress('searching');
    const found = await describeLocation(result.coordinates);
    if (mine !== request.current) return;
    setAddress(found ? 'found' : 'not-found');
    if (found) setPosition(result.coordinates, found);
  }, [setPosition]);

  const needsReading = Boolean(draft?.detailsConfirmed && !draft.location.coordinates);

  // Read the position on arrival, but only where permission has already been given.
  const arrived = useRef(false);
  useEffect(() => {
    if (arrived.current || !features.autoLocate || !needsReading) return;
    arrived.current = true;
    void hasLocationPermission().then((granted) => {
      if (granted) void locate();
    });
  }, [needsReading, locate]);

  useEffect(
    () => () => {
      request.current += 1;
    },
    [],
  );

  if (!draft?.detailsConfirmed) return <Redirect href="/" />;

  const { location, locationConfirmed, detectedAddress } = draft;
  const { coordinates } = location;
  const hasPlace = Boolean(coordinates || location.addressText.trim() || location.landmark.trim());

  /** Any change means the citizen has to confirm the place again. */
  const change = (changes: Partial<ComplaintLocation>) =>
    update({ location: { ...location, ...changes }, locationConfirmed: false });

  /** Stops any reading in progress, so that it cannot change a confirmed place. */
  function settle() {
    request.current += 1;
    busy.current = false;
    setLocating(false);
    setAddress('none');
  }

  return (
    <Screen
      back
      language
      step={3}
      title={t('locationTitle')}
      footer={
        <Button
          testID="confirm-location"
          label={t('continue')}
          disabled={!hasPlace || !locationConfirmed}
          onPress={() => {
            settle();
            router.push('/review');
          }}
        />
      }>
      {features.gps ? (
        <LocationCard
          locating={locating}
          coordinates={coordinates}
          error={error}
          address={address}
          detectedAddress={detectedAddress}
          addressText={location.addressText}
          onLocate={locate}
          onRemove={() => {
            settle();
            update({
              location: {
                ...location,
                coordinates: null,
                // An address that came from this reading leaves with it.
                addressText: location.addressText === detectedAddress ? '' : location.addressText,
              },
              detectedAddress: null,
              locationConfirmed: false,
            });
          }}
          onUseAddress={() => change({ addressText: detectedAddress ?? '' })}
        />
      ) : null}

      <Field
        testID="address-input"
        label={t('address')}
        placeholder={t('addressPlaceholder')}
        maxLength={LIMITS.addressMax}
        // Room for a detected address, and more as it needs it.
        multiline
        compact
        value={location.addressText}
        onChangeText={(addressText) => change({ addressText })}
      />
      <Field
        testID="landmark-input"
        label={t('landmark')}
        placeholder={t('landmarkPlaceholder')}
        maxLength={LIMITS.landmarkMax}
        value={location.landmark}
        onChangeText={(landmark) => change({ landmark })}
      />

      {hasPlace ? (
        <Checkbox
          testID="location-checkbox"
          label={t('confirmLocation')}
          checked={locationConfirmed}
          onChange={(checked) => update({ locationConfirmed: checked })}
        />
      ) : (
        <Note>{t('locationNeeded')}</Note>
      )}
    </Screen>
  );
}

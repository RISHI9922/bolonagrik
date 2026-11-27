import { Redirect, router } from 'expo-router';
import { useState } from 'react';

import { LIMITS } from '@shared/complaint';
import type { ComplaintLocation } from '@shared/complaint';

import { Button } from '@/components/Button';
import { formatCoordinates } from '@/components/Complaint';
import { Checkbox, Field } from '@/components/Form';
import { Screen } from '@/components/Screen';
import { Detail, Notice, Section } from '@/components/Surface';
import { Txt } from '@/components/Txt';
import type { StringKey } from '@/i18n/strings';
import { features } from '@/platform/features';
import { readCurrentLocation } from '@/platform/location';
import type { LocationError } from '@/platform/location';
import { useDraft } from '@/state/draft';
import { usePreferences } from '@/state/preferences';
import { colors } from '@/theme/tokens';

const ERRORS: Record<LocationError, StringKey> = {
  denied: 'gpsDenied',
  unavailable: 'gpsUnavailable',
  unsupported: 'gpsUnsupported',
};

export default function LocationScreen() {
  const { t } = usePreferences();
  const { draft, update } = useDraft();
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<LocationError | null>(null);

  if (!draft?.detailsConfirmed) return <Redirect href="/" />;

  const { location, locationConfirmed } = draft;
  const { coordinates } = location;
  const hasPlace = Boolean(coordinates || location.addressText.trim() || location.landmark.trim());

  /** Any change means the citizen has to confirm the place again. */
  const change = (changes: Partial<ComplaintLocation>) =>
    update({ location: { ...location, ...changes }, locationConfirmed: false });

  async function locate() {
    setLocating(true);
    setError(null);
    const result = await readCurrentLocation();
    setLocating(false);
    if (result.ok) change({ coordinates: result.coordinates });
    else setError(result.error);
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
          disabled={!hasPlace || !locationConfirmed || locating}
          onPress={() => router.push('/review')}
        />
      }>
      {features.gps ? (
        <>
          <Button
            testID="use-gps"
            variant="secondary"
            icon="location"
            label={t(locating ? 'locating' : 'useGps')}
            busy={locating}
            onPress={locate}
          />
          {error ? (
            <Notice testID="gps-error" tone="warning">
              {t(ERRORS[error])}
            </Notice>
          ) : null}
        </>
      ) : (
        <Txt color={colors.textMuted}>{t('locationManual')}</Txt>
      )}
      {coordinates ? (
        <Section title={t('gpsReading')}>
          <Detail
            label={t('accuracy', { m: Math.round(coordinates.accuracyMeters) })}
            value={formatCoordinates(location)}
          />
          <Button
            variant="text"
            label={t('removeGps')}
            onPress={() => change({ coordinates: null })}
          />
        </Section>
      ) : null}

      <Field
        testID="address-input"
        label={t('address')}
        placeholder={t('addressPlaceholder')}
        maxLength={LIMITS.addressMax}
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
        <Notice>{t('locationNeeded')}</Notice>
      )}
    </Screen>
  );
}

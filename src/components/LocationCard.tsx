/** The position read from the phone: what is happening, what was found, and what to do about it. */
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import type { Coordinates } from '@shared/complaint';

import type { StringKey } from '@/i18n/strings';
import { features } from '@/platform/features';
import type { LocationError } from '@/platform/location';
import { usePreferences } from '@/state/preferences';
import { colors, size, space } from '@/theme/tokens';

import { Button } from './Button';
import { Icon } from './Icon';
import { Card, Detail, DetailGrid, Notice } from './Surface';
import { Txt } from './Txt';

const ERRORS: Record<LocationError, StringKey> = {
  denied: 'gpsDenied',
  blocked: 'gpsBlocked',
  disabled: 'gpsDisabled',
  timeout: 'gpsTimeout',
  unavailable: 'gpsUnavailable',
  unsupported: 'gpsUnsupported',
};

export type AddressState = 'none' | 'searching' | 'found' | 'not-found';

export function LocationCard({
  locating,
  coordinates,
  error,
  address,
  detectedAddress,
  addressText,
  onLocate,
  onRemove,
  onUseAddress,
}: {
  locating: boolean;
  coordinates: Coordinates | null;
  error: LocationError | null;
  address: AddressState;
  detectedAddress: string | null;
  addressText: string;
  onLocate: () => void;
  onRemove: () => void;
  onUseAddress: () => void;
}) {
  const { t } = usePreferences();
  const status: StringKey = locating
    ? 'locating'
    : coordinates
      ? 'gpsStatusFound'
      : error
        ? 'gpsStatusFailed'
        : 'gpsStatusIdle';

  return (
    <Card testID="gps-card">
      <View style={styles.status} accessibilityLiveRegion="polite">
        {locating ? (
          <ActivityIndicator size="small" color={colors.ink} />
        ) : (
          <Icon name={coordinates ? 'checkCircle' : 'location'} size={size.iconSmall} />
        )}
        <Txt testID="gps-status" variant="label" style={styles.fill} accessibilityRole="text">
          {t(status)}
        </Txt>
      </View>

      {coordinates ? (
        // Six decimals are finer than any phone can measure; the accuracy says how far to trust them.
        <DetailGrid
          items={[
            { label: t('latitude'), value: coordinates.latitude.toFixed(6) },
            { label: t('longitude'), value: coordinates.longitude.toFixed(6) },
            {
              label: t('accuracyLabel'),
              value: t('withinMetres', { m: Math.round(coordinates.accuracyMeters) }),
            },
          ]}
        />
      ) : locating ? null : (
        <Txt variant="small" color={colors.textMuted}>
          {t(features.autoLocate ? 'gpsWhy' : 'locationManual')}
        </Txt>
      )}

      {address === 'searching' ? (
        <Txt variant="small" color={colors.textMuted}>
          {t('addressSearching')}
        </Txt>
      ) : null}
      {address === 'not-found' ? (
        <Txt testID="gps-no-address" variant="small" color={colors.textMuted}>
          {t('addressNotFound')}
        </Txt>
      ) : null}
      {coordinates && detectedAddress ? (
        // Once the address is in the field below, it is not repeated here.
        addressText === detectedAddress ? (
          <Txt variant="small" color={colors.textMuted}>
            {t('detectedAddressHint')}
          </Txt>
        ) : (
          <>
            <Detail label={t('detectedAddress')} value={detectedAddress} />
            <Button variant="secondary" label={t('useDetectedAddress')} onPress={onUseAddress} />
          </>
        )
      ) : null}

      {error ? (
        <Notice testID="gps-error" tone="warning">
          {t(ERRORS[error])}
        </Notice>
      ) : null}
      {error === 'blocked' && features.openSettings ? (
        <Button variant="secondary" label={t('openSettings')} onPress={features.openSettings} />
      ) : null}

      <Button
        testID="use-gps"
        variant={coordinates ? 'secondary' : 'primary'}
        icon="location"
        label={t('useGps')}
        busy={locating}
        onPress={onLocate}
      />
      {coordinates ? <Button variant="text" label={t('removeGps')} onPress={onRemove} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  status: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  fill: { flex: 1 },
});

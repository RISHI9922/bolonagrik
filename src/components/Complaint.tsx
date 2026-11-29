/** How a saved complaint is presented, and the labels shared by several screens. */
import { StyleSheet, View } from 'react-native';

import type { Category, Complaint, ComplaintLocation, InputMethod } from '@shared/complaint';

import type { StringKey } from '@/i18n/strings';
import { COPY } from '@/platform/features';
import { usePreferences } from '@/state/preferences';
import type { Translate } from '@/state/preferences';
import { colors, radius, size, space } from '@/theme/tokens';

import { Txt } from './Txt';

export const INPUT_LABELS: Record<InputMethod, StringKey> = {
  speech: 'inputSpeech',
  typed: 'inputTyped',
  sample: 'inputSample',
};

/** Translated names of the generic department suggestions. */
export const DEPARTMENT_LABELS: Record<Category, StringKey> = {
  roads: 'deptRoads',
  garbage: 'deptGarbage',
  streetlights: 'deptStreetlights',
  water: 'deptWater',
  drainage: 'deptDrainage',
  other: 'departmentUnknown',
};

export function formatTime(iso: string, language: string): string {
  return new Date(iso).toLocaleString(`${language}-IN`, { dateStyle: 'medium', timeStyle: 'short' });
}

export function formatCoordinates(location: ComplaintLocation): string {
  const point = location.coordinates;
  return point ? `${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)}` : '';
}

export function locationSummary(location: ComplaintLocation, t: Translate): string {
  return (
    [location.addressText, location.landmark].filter(Boolean).join(' · ') ||
    `${t('gps')} ${formatCoordinates(location)}`
  );
}

export function StatusBadge({ status }: { status: Complaint['status'] }) {
  const { t } = usePreferences();
  return (
    <View style={styles.badge} testID={`status-${status}`}>
      <View style={styles.dot} />
      <Txt variant="caption" weight="semibold" style={styles.badgeText}>
        {t(COPY.status)}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
    borderRadius: radius.small,
    backgroundColor: colors.surface,
  },
  badgeText: { flexShrink: 1 },
  dot: {
    width: space.sm,
    height: space.sm,
    borderRadius: radius.full,
    borderWidth: size.strong,
    borderColor: colors.ink,
  },
});

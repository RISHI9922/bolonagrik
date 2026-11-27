/** Content structure: sections, rows, notices and full-screen states. */
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, size, space } from '@/theme/tokens';

import { Button } from './Button';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { Txt } from './Txt';

/** Tones differ by fill, line style and weight, never by colour. */
const TONES = {
  info: { icon: 'info', box: 'info' },
  success: { icon: 'checkCircle', box: 'success' },
  warning: { icon: 'warning', box: 'warning' },
  error: { icon: 'warning', box: 'error' },
} as const;

export function Notice({
  tone = 'info',
  children,
  testID,
}: {
  tone?: keyof typeof TONES;
  children: string;
  testID?: string;
}) {
  const { icon, box } = TONES[tone];
  return (
    <View
      testID={testID}
      role={tone === 'error' ? 'alert' : undefined}
      accessibilityLiveRegion={tone === 'error' ? 'polite' : undefined}
      style={[styles.notice, styles[box]]}>
      <Icon name={icon} size={20} color={colors.ink} />
      <Txt variant="small" weight={tone === 'error' ? 'semibold' : 'regular'} style={styles.fill}>
        {children}
      </Txt>
    </View>
  );
}

/** A titled group separated from its neighbours by a single rule. */
export function Section({
  title,
  action,
  children,
  rule = true,
}: {
  /** Leave out the line above when what comes before already ends with one. */
  rule?: boolean;
  title?: string;
  action?: { label: string; onPress: () => void; testID?: string };
  children: ReactNode;
}) {
  return (
    <View style={[styles.section, rule && styles.ruled]}>
      {title ? (
        <View style={styles.sectionHeader}>
          <Txt variant="heading" style={styles.fill}>
            {title}
          </Txt>
          {action ? <Button variant="text" {...action} /> : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Txt variant="caption" color={colors.textMuted}>
        {label}
      </Txt>
      <Txt selectable>{value}</Txt>
    </View>
  );
}

/** A tappable row: icon, title, optional detail and a chevron. */
export function ListRow({
  icon,
  title,
  detail,
  onPress,
  testID,
  expanded,
}: {
  icon: IconName;
  title: string;
  detail?: string;
  onPress: () => void;
  testID?: string;
  expanded?: boolean;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      aria-expanded={expanded}
      android_ripple={{ color: colors.ripple }}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Icon name={icon} color={colors.ink} />
      <View style={styles.fill}>
        <Txt weight="semibold">{title}</Txt>
        {detail ? (
          <Txt variant="small" color={colors.textMuted}>
            {detail}
          </Txt>
        ) : null}
      </View>
      <Icon name="next" color={colors.textMuted} />
    </Pressable>
  );
}

/** Loading, empty and error states share one centred arrangement. */
export function StateView({
  icon,
  message,
  busy,
  action,
  tone = 'info',
  testID,
}: {
  icon?: IconName;
  message: string;
  busy?: boolean;
  action?: { label: string; onPress: () => void; testID?: string };
  tone?: 'info' | 'error';
  testID?: string;
}) {
  const color = tone === 'error' ? colors.ink : colors.textMuted;
  return (
    <View
      testID={testID}
      role={tone === 'error' ? 'alert' : undefined}
      accessibilityLiveRegion="polite"
      style={styles.state}>
      {busy ? <ActivityIndicator size="large" color={colors.ink} /> : null}
      {icon && !busy ? <Icon name={icon} size={40} color={color} /> : null}
      <Txt center color={color}>
        {message}
      </Txt>
      {action ? <Button variant="secondary" {...action} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.control,
    borderColor: colors.ink,
  },
  info: { backgroundColor: colors.surface },
  success: { borderWidth: size.outline },
  warning: { borderWidth: size.outline, borderStyle: 'dashed' },
  error: { borderWidth: size.strong },
  section: {
    gap: space.md,
    paddingTop: space.lg,
  },
  ruled: { borderTopWidth: size.hairline, borderTopColor: colors.divider },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  row: {
    minHeight: size.button + space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.sm,
    borderBottomWidth: size.hairline,
    borderBottomColor: colors.divider,
  },
  pressed: { backgroundColor: colors.surface },
  state: { alignItems: 'center', gap: space.md, paddingVertical: space.xxl },
});

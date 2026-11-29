/** Content structure: cards, sections, rows, notices and full-screen states. */
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, View } from 'react-native';

import { colors, radius, size, space } from '@/theme/tokens';

import { Button } from './Button';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { Txt } from './Txt';

/** Tones differ by icon, fill, edge and weight, never by colour. */
const TONES = {
  info: 'info',
  success: 'checkCircle',
  warning: 'warning',
  error: 'warning',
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
  return (
    <View
      testID={testID}
      role={tone === 'error' ? 'alert' : undefined}
      accessibilityLiveRegion={tone === 'error' ? 'polite' : undefined}
      style={[styles.notice, styles[tone]]}>
      <Icon name={TONES[tone]} size={size.iconSmall} color={colors.ink} />
      <Txt variant="small" weight={tone === 'error' ? 'semibold' : 'regular'} style={styles.fill}>
        {children}
      </Txt>
    </View>
  );
}

/** A quiet line of background information, such as the demonstration notice. */
export function Note({ children, testID }: { children: string; testID?: string }) {
  return (
    <View testID={testID} style={styles.note}>
      <Icon name="info" size={size.iconSmall} color={colors.textMuted} />
      <Txt variant="small" color={colors.textMuted} style={styles.fill}>
        {children}
      </Txt>
    </View>
  );
}

/** One bordered group of related content. */
export function Card({ children, testID }: { children: ReactNode; testID?: string }) {
  return (
    <View testID={testID} style={styles.card}>
      {children}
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
          {action ? (
            <View style={styles.sectionAction}>
              <Button variant="text" {...action} />
            </View>
          ) : null}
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

/** Short details side by side, wrapping onto new lines as needed. */
export function DetailGrid({ items }: { items: { label: string; value: string }[] }) {
  return (
    <View style={styles.grid}>
      {items.map((item) => (
        <View key={item.label} style={styles.cell}>
          <Detail {...item} />
        </View>
      ))}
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
}: {
  icon: IconName;
  title: string;
  detail?: string;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      android_ripple={{ color: colors.ripple }}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Icon name={icon} size={size.iconSmall} color={colors.ink} />
      <View style={styles.fill}>
        <Txt weight="semibold">{title}</Txt>
        {detail ? (
          <Txt variant="small" color={colors.textMuted}>
            {detail}
          </Txt>
        ) : null}
      </View>
      <Icon name="next" size={size.iconSmall} color={colors.textMuted} />
    </Pressable>
  );
}

/** An on/off setting. The whole row is the switch, so there is one large target. */
export function ToggleRow({
  icon,
  title,
  detail,
  value,
  onToggle,
  testID,
}: {
  icon: IconName;
  title: string;
  detail: string;
  value: boolean;
  onToggle: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      role="switch"
      aria-checked={value}
      android_ripple={{ color: colors.ripple }}
      onPress={onToggle}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Icon name={icon} size={size.iconSmall} color={colors.ink} />
      <View style={styles.fill}>
        <Txt weight="semibold">{title}</Txt>
        <Txt variant="small" color={colors.textMuted}>
          {detail}
        </Txt>
      </View>
      {/* Drawn only: the row receives the touch and tells the screen reader the state. */}
      <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants">
        <Switch
          value={value}
          trackColor={{ false: colors.controlBorder, true: colors.ink }}
          thumbColor={colors.onInk}
          focusable={false}
        />
      </View>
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
      {icon && !busy ? <Icon name={icon} size={size.iconLarge} color={color} /> : null}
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
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.control,
    borderWidth: size.hairline,
  },
  info: { backgroundColor: colors.surface, borderColor: colors.surface },
  success: { borderColor: colors.divider },
  warning: { borderColor: colors.controlBorder },
  error: { borderColor: colors.ink, borderWidth: size.strong },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  card: {
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.control,
    borderWidth: size.hairline,
    borderColor: colors.divider,
  },
  section: { gap: space.md, paddingTop: space.lg },
  ruled: { borderTopWidth: size.hairline, borderTopColor: colors.divider },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  // The action's touch area may reach past the line of the heading without moving it.
  sectionAction: { marginVertical: -space.md, marginRight: -space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, rowGap: space.md },
  cell: { flexGrow: 1, flexBasis: size.tile - space.xl },
  row: {
    minHeight: size.touch + space.sm,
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

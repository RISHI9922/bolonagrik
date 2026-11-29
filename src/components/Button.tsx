import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import type { PressableProps } from 'react-native';

import { colors, radius, size, space } from '@/theme/tokens';

import { Icon } from './Icon';
import type { IconName } from './Icon';
import { Txt } from './Txt';

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  label: string;
  variant?: 'primary' | 'secondary' | 'text';
  icon?: IconName;
  busy?: boolean;
  /** Share a `ButtonRow` equally with sibling buttons; longer labels need more width each. */
  grow?: boolean | 'medium' | 'wide';
}

/**
 * Buttons side by side with equal widths while each still has room for its label
 * at the current text size, and stacked at full width when it does not.
 */
export function ButtonRow({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

export function Button({
  label,
  variant = 'primary',
  icon,
  busy,
  disabled,
  grow,
  ...props
}: ButtonProps) {
  const { fontScale } = useWindowDimensions();
  const inactive = Boolean(disabled || busy);
  const foreground =
    disabled && !busy ? colors.textMuted : variant === 'primary' ? colors.onInk : colors.ink;
  const width = grow === 'wide' ? size.pairWide : grow === 'medium' ? size.pairMedium : size.pair;
  const basis = width * Math.min(fontScale, 2);
  return (
    // The wrapper clips the Android ripple to the rounded corners.
    <View style={[styles.clip, grow ? [styles.shared, { flexBasis: basis }] : null]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: inactive, busy }}
        disabled={inactive}
        android_ripple={{ color: variant === 'primary' ? colors.rippleOnInk : colors.ripple }}
        {...props}
        style={({ pressed }) => [
          styles.base,
          styles[variant],
          grow ? styles.fill : null,
          pressed && styles.pressed,
          disabled && !busy && (variant === 'text' ? null : styles.disabled),
        ]}>
        {busy ? <ActivityIndicator size="small" color={foreground} /> : null}
        {icon && !busy ? <Icon name={icon} size={size.iconSmall} color={foreground} /> : null}
        <Txt variant="label" color={foreground} center style={styles.label}>
          {label}
        </Txt>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch', gap: space.sm },
  // Never wider than its row, however large the text; the label wraps instead.
  clip: { maxWidth: '100%', borderRadius: radius.control, overflow: 'hidden' },
  shared: { flexGrow: 1 },
  // Buttons that share a row are as tall as the tallest of them.
  fill: { flexGrow: 1 },
  base: {
    minHeight: size.button,
    minWidth: size.touch,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.control,
    borderWidth: size.hairline,
  },
  primary: { backgroundColor: colors.ink, borderColor: colors.ink },
  secondary: { backgroundColor: colors.background, borderColor: colors.divider },
  text: { borderColor: 'transparent', paddingHorizontal: space.sm },
  label: { flexShrink: 1 },
  pressed: { opacity: 0.75 },
  disabled: { backgroundColor: colors.surface, borderColor: colors.divider },
});

import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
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
  /** Share a row equally with sibling buttons. */
  grow?: boolean;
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
  const inactive = Boolean(disabled || busy);
  const foreground = variant === 'primary' ? colors.onInk : colors.ink;
  return (
    // The wrapper clips the Android ripple to the rounded corners.
    <View style={[styles.clip, grow && styles.grow]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: inactive, busy }}
        disabled={inactive}
        android_ripple={{ color: variant === 'primary' ? colors.rippleOnInk : colors.ripple }}
        {...props}
        style={({ pressed }) => [
          styles.base,
          styles[variant],
          pressed && styles.pressed,
          inactive && styles.inactive,
        ]}>
        {busy ? <ActivityIndicator color={foreground} /> : null}
        {icon && !busy ? <Icon name={icon} size={20} color={foreground} /> : null}
        <Txt variant="label" color={foreground} center style={styles.label}>
          {label}
        </Txt>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { borderRadius: radius.control, overflow: 'hidden' },
  grow: { flex: 1 },
  base: {
    minHeight: size.button,
    minWidth: size.touch,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.control,
    borderWidth: size.outline,
  },
  primary: { backgroundColor: colors.ink, borderColor: colors.ink },
  secondary: { backgroundColor: colors.background, borderColor: colors.ink },
  text: { minHeight: size.touch, borderColor: 'transparent', paddingHorizontal: space.sm },
  label: { flexShrink: 1 },
  pressed: { opacity: 0.8 },
  inactive: { opacity: 0.4 },
});

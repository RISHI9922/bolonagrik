import { Children } from 'react';
import { StyleSheet, Text } from 'react-native';
import type { TextProps, TextStyle } from 'react-native';

import { colors, fontFamily, textLineHeight, type } from '@/theme/tokens';
import type { FontWeight, TypeVariant } from '@/theme/tokens';

export interface TxtProps extends TextProps {
  variant?: TypeVariant;
  weight?: FontWeight;
  color?: string;
  center?: boolean;
}

export function Txt({ variant = 'body', weight, color, center, style, ...props }: TxtProps) {
  const preset = type[variant];
  const content = Children.toArray(props.children)
    .filter((child) => typeof child === 'string')
    .join('');
  const text: TextStyle = {
    fontSize: preset.fontSize,
    lineHeight: textLineHeight(variant, content),
    fontFamily: fontFamily(preset.role, weight ?? preset.weight, content),
    color: color ?? colors.ink,
  };
  return (
    <Text
      accessibilityRole={preset.role === 'heading' ? 'header' : undefined}
      {...props}
      style={[text, center && styles.center, style]}
    />
  );
}

const styles = StyleSheet.create({ center: { textAlign: 'center' } });

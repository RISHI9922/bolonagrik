import { Children } from 'react';
import { StyleSheet, Text } from 'react-native';
import type { TextProps, TextStyle } from 'react-native';

import { colors, fontFamily, indicScript } from '@/theme/tokens';
import type { FontRole, FontWeight } from '@/theme/tokens';

type Variant = 'display' | 'title' | 'heading' | 'body' | 'small' | 'label' | 'caption';

const VARIANTS: Record<
  Variant,
  { role: FontRole; weight: FontWeight; fontSize: number; lineHeight: number }
> = {
  display: { role: 'heading', weight: 'bold', fontSize: 28, lineHeight: 36 },
  title: { role: 'heading', weight: 'bold', fontSize: 22, lineHeight: 30 },
  heading: { role: 'heading', weight: 'bold', fontSize: 18, lineHeight: 26 },
  body: { role: 'body', weight: 'regular', fontSize: 16, lineHeight: 24 },
  small: { role: 'body', weight: 'regular', fontSize: 14, lineHeight: 20 },
  label: { role: 'body', weight: 'semibold', fontSize: 14, lineHeight: 20 },
  caption: { role: 'body', weight: 'regular', fontSize: 12, lineHeight: 18 },
};

/** Indic vowel signs sit above and below the line and need more room. */
const INDIC_LINE_SCALE = 1.15;

export interface TxtProps extends TextProps {
  variant?: Variant;
  weight?: FontWeight;
  color?: string;
  center?: boolean;
}

export function Txt({ variant = 'body', weight, color, center, style, ...props }: TxtProps) {
  const preset = VARIANTS[variant];
  const isHeading = variant === 'display' || variant === 'title' || variant === 'heading';
  const content = Children.toArray(props.children)
    .filter((child) => typeof child === 'string')
    .join('');
  const text: TextStyle = {
    fontSize: preset.fontSize,
    lineHeight: indicScript(content)
      ? Math.round(preset.lineHeight * INDIC_LINE_SCALE)
      : preset.lineHeight,
    fontFamily: fontFamily(preset.role, weight ?? preset.weight, content),
    color: color ?? colors.ink,
  };
  return (
    <Text
      accessibilityRole={isHeading ? 'header' : undefined}
      {...props}
      style={[text, center && styles.center, style]}
    />
  );
}

const styles = StyleSheet.create({ center: { textAlign: 'center' } });

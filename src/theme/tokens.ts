/**
 * The design system's only source of colour, spacing, size and type. Screens use
 * these names; a test rejects raw spacing numbers elsewhere.
 */
import { Platform } from 'react-native';

/** Strictly black, white and neutral greys. A test rejects any other colour. */
export const colors = {
  background: '#FFFFFF',
  surface: '#F5F5F5',
  ink: '#0A0A0A',
  /** 10.4:1 on white. */
  textMuted: '#404040',
  onInk: '#FFFFFF',
  /** Decorative only. */
  divider: '#D4D4D4',
  /** 4.7:1 on white, so control outlines and quiet labels remain visible. */
  controlBorder: '#737373',
  selected: '#EBEBEB',
  ripple: 'rgba(0, 0, 0, 0.10)',
  rippleOnInk: 'rgba(255, 255, 255, 0.24)',
  scrim: 'rgba(0, 0, 0, 0.5)',
} as const;

export const space = { none: 0, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { control: 14, sheet: 20, full: 999 } as const;

export const size = {
  touch: 48,
  button: 52,
  appBar: 56,
  tabBar: 64,
  icon: 24,
  /** Outer size of the microphone orb; its pressable centre is about two thirds. */
  orb: 164,
  orbCompact: 136,
  /** For very short windows, such as with the keyboard open. */
  orbSmall: 108,
  textArea: 120,
  hairline: 1,
  outline: 1.5,
  strong: 2,
} as const;

export const layout = {
  maxWidth: 560,
  /** Horizontal margin of every screen. Wider on tablets and unfolded phones. */
  gutter: (width: number) => (width >= 600 ? space.xl : space.lg),
  /** Below this height (landscape, or a keyboard) screens use their compact form. */
  compactHeight: 520,
  shortHeight: 440,
  /** From this height there is room for the full-size orb and what sits below it. */
  roomyHeight: 800,
} as const;

export type FontWeight = 'regular' | 'semibold' | 'bold';
export type FontRole = 'heading' | 'body';
export type IndicScript = 'Devanagari' | 'Bengali';

export function indicScript(text: string): IndicScript | null {
  if (/[ঀ-৿]/.test(text)) return 'Bengali';
  // The danda (U+0964-5) is shared punctuation, so it does not decide the script.
  if (/[ऀ-ॣ०-ॿ]/.test(text)) return 'Devanagari';
  return null;
}

const LATIN: Record<FontRole, Record<FontWeight, string>> = {
  heading: { regular: 'Manrope_700Bold', semibold: 'Manrope_700Bold', bold: 'Manrope_700Bold' },
  body: { regular: 'Inter_400Regular', semibold: 'Inter_600SemiBold', bold: 'Inter_600SemiBold' },
};

/**
 * Android applies one custom font per text element and synthesises no weights,
 * so Hindi and Bengali text is given its bundled Noto face by script. Other
 * scripts fall back to the system fonts. The web uses a normal fallback list.
 */
export function fontFamily(role: FontRole, weight: FontWeight, text = ''): string {
  const latin = LATIN[role][weight];
  const heavy = role === 'heading' || weight !== 'regular' ? '600SemiBold' : '400Regular';
  if (Platform.OS === 'web') {
    return `${latin}, NotoSansDevanagari_${heavy}, NotoSansBengali_${heavy}, system-ui, sans-serif`;
  }
  const script = indicScript(text);
  return script ? `NotoSans${script}_${heavy}` : latin;
}

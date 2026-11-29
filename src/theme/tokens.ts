/**
 * The design system's only source of colour, spacing, size and type. Screens use
 * these names; a test rejects raw spacing numbers elsewhere.
 */
import { Platform } from 'react-native';

/** Strictly black, white and neutral greys. A test rejects any other colour. */
export const colors = {
  background: '#FFFFFF',
  surface: '#F5F5F5',
  ink: '#111111',
  /** Supporting text. 4.7:1 on white; use ink for text on `surface`. */
  textMuted: '#737373',
  onInk: '#FFFFFF',
  /** Card edges, rules and outline buttons, whose text identifies them. */
  divider: '#E5E5E5',
  /** 3.5:1 on white: the edge of anything that is typed into or ticked. */
  controlBorder: '#8A8A8A',
  ripple: 'rgba(0, 0, 0, 0.08)',
  rippleOnInk: 'rgba(255, 255, 255, 0.24)',
  scrim: 'rgba(0, 0, 0, 0.5)',
} as const;

/** A four-point scale. */
export const space = { none: 0, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { small: 8, control: 12, sheet: 16, full: 999 } as const;

/** Starting sizes. Anything holding text takes them as a minimum and grows with it. */
export const size = {
  touch: 48,
  button: 48,
  input: 48,
  appBar: 56,
  /** The tab bar without its label line and the bottom inset. */
  tabBar: 48,
  /** The visible part of a control whose touch area is `touch` high. */
  pill: 36,
  icon: 24,
  iconSmall: 20,
  iconLarge: 40,
  /** Outer size of the microphone orb; its pressable centre is about two thirds. */
  orb: 144,
  orbCompact: 128,
  orbSmall: 108,
  /** A text area of about four lines, and one of about two. */
  textArea: 112,
  textAreaSmall: 72,
  /** Narrowest width of a button that shares a row; below it the row stacks. */
  pair: 132,
  pairMedium: 148,
  pairWide: 200,
  /** Narrowest category tile. */
  tile: 136,
  thumbnail: 80,
  checkbox: 22,
  progress: 3,
  /** Height of the logo artwork in the home header, and on the first screen. */
  logo: 24,
  logoLarge: 32,
  hairline: 1,
  strong: 1.5,
} as const;

export const layout = {
  maxWidth: 560,
  /** Horizontal margin of every screen. Narrower on small phones, wider on tablets. */
  gutter: (width: number) => (width >= 600 ? 24 : width < 360 ? 16 : 20),
  /** Room needed, above any keyboard, for actions to stay fixed at the bottom. */
  pinHeight: 520,
  /** Above this text size the bottom actions scroll with the page. */
  pinFontScale: 1.3,
  /** Landscape phones. */
  compactHeight: 520,
  shortHeight: 640,
  /** From this height there is room for the full-size orb and what sits below it. */
  roomyHeight: 840,
} as const;

export type FontWeight = 'regular' | 'semibold' | 'bold';
export type FontRole = 'heading' | 'body';
export type IndicScript = 'Devanagari' | 'Bengali';

interface TypeStyle {
  role: FontRole;
  weight: FontWeight;
  fontSize: number;
  lineHeight: number;
}

/** Page titles 26, section headings 18, body and buttons 15, supporting text 12-13. */
export const type = {
  title: { role: 'heading', weight: 'bold', fontSize: 26, lineHeight: 34 },
  heading: { role: 'heading', weight: 'bold', fontSize: 18, lineHeight: 26 },
  body: { role: 'body', weight: 'regular', fontSize: 15, lineHeight: 22 },
  label: { role: 'body', weight: 'semibold', fontSize: 15, lineHeight: 20 },
  small: { role: 'body', weight: 'regular', fontSize: 13, lineHeight: 19 },
  caption: { role: 'body', weight: 'regular', fontSize: 12, lineHeight: 16 },
} as const satisfies Record<string, TypeStyle>;

export type TypeVariant = keyof typeof type;

export function indicScript(text: string): IndicScript | null {
  if (/[ঀ-৿]/.test(text)) return 'Bengali';
  // The danda (U+0964-5) is shared punctuation, so it does not decide the script.
  if (/[ऀ-ॣ०-ॿ]/.test(text)) return 'Devanagari';
  return null;
}

/** Indic vowel signs sit above and below the line and need more room. */
export function lineHeightFor(variant: TypeVariant, text: string): number {
  const { lineHeight } = type[variant];
  return indicScript(text) ? Math.round(lineHeight * 1.15) : lineHeight;
}

/**
 * The line height to give a text element. Android lays Hindi and Bengali out with
 * the font's own spacing: with a set line height it measured some of their lines
 * too short and dropped the last word of buttons and headings.
 */
export function textLineHeight(variant: TypeVariant, text: string): number | undefined {
  if (Platform.OS === 'android' && indicScript(text)) return undefined;
  return lineHeightFor(variant, text);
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


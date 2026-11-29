/** The BoloNagrik logo: the approved "speaking lamp" symbol beside the name. */
import { Image, StyleSheet } from 'react-native';
import type { ImageSourcePropType } from 'react-native';

import { size } from '@/theme/tokens';

const lockup = require('../../assets/images/brand-lockup.png') as ImageSourcePropType;

/** Proportions of the artwork, which is trimmed to its edges so that it aligns. */
const SHAPE = 1600 / 313;

export function Brand({ height = size.logo }: { height?: number }) {
  return (
    <Image
      testID="brand-logo"
      accessibilityRole="header"
      accessibilityLabel="BoloNagrik"
      source={lockup}
      style={[styles.logo, { height, width: height * SHAPE }]}
      resizeMode="contain"
    />
  );
}

// Never wider than the screen, however narrow it is.
const styles = StyleSheet.create({ logo: { maxWidth: '100%' } });

import { SymbolView } from 'expo-symbols';
import { Platform, useWindowDimensions } from 'react-native';

import { colors, size as sizes } from '@/theme/tokens';

/** Material Symbols on Android and the web, SF Symbols on iOS. */
const ICONS = {
  mic: { ios: 'mic.fill', android: 'mic', web: 'mic' },
  stop: { ios: 'stop.fill', android: 'stop', web: 'stop' },
  back: { ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' },
  check: { ios: 'checkmark', android: 'check', web: 'check' },
  checkCircle: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
  next: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  location: { ios: 'location.fill', android: 'my_location', web: 'my_location' },
  camera: { ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' },
  gallery: { ios: 'photo.on.rectangle', android: 'photo_library', web: 'photo_library' },
  language: { ios: 'globe', android: 'translate', web: 'translate' },
  keyboard: { ios: 'keyboard', android: 'keyboard', web: 'keyboard' },
  sample: { ios: 'text.quote', android: 'description', web: 'description' },
  list: { ios: 'list.bullet', android: 'list_alt', web: 'list_alt' },
  settings: { ios: 'gearshape', android: 'settings', web: 'settings' },
  info: { ios: 'info.circle', android: 'info', web: 'info' },
  warning: { ios: 'exclamationmark.triangle', android: 'warning', web: 'warning' },
  offline: { ios: 'wifi.slash', android: 'cloud_off', web: 'cloud_off' },
  draft: { ios: 'square.and.pencil', android: 'edit_note', web: 'edit_note' },
  roads: { ios: 'road.lanes', android: 'add_road', web: 'add_road' },
  garbage: { ios: 'trash', android: 'delete', web: 'delete' },
  streetlights: { ios: 'lightbulb', android: 'lightbulb', web: 'lightbulb' },
  water: { ios: 'drop', android: 'water_drop', web: 'water_drop' },
  drainage: { ios: 'water.waves', android: 'waves', web: 'waves' },
  other: { ios: 'ellipsis.circle', android: 'more_horiz', web: 'more_horiz' },
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({
  name,
  size = sizes.icon,
  color = colors.ink,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  const { fontScale } = useWindowDimensions();
  // On Android an icon is a character in a font, which the system text size would
  // enlarge beyond its box and cut off. Icons are drawn at their set size.
  const glyph = Platform.OS === 'android' ? size / fontScale : size;
  return (
    <SymbolView
      name={ICONS[name]}
      size={glyph}
      tintColor={color}
      style={{ width: size, height: size }}
    />
  );
}

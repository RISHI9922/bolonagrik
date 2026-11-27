import { SymbolView } from 'expo-symbols';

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
  return <SymbolView name={ICONS[name]} size={size} tintColor={color} />;
}

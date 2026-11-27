/** The microphone control: the Ink orb, sized for the window. */
import { useWindowDimensions } from 'react-native';

import { layout, size } from '@/theme/tokens';

import { Orb } from './Orb';
import type { OrbState } from './Orb';

export function MicButton({
  label,
  onPress,
  state,
  level,
  disabled,
  testID,
}: {
  label: string;
  onPress: () => void;
  state?: OrbState;
  level?: number;
  disabled?: boolean;
  testID?: string;
}) {
  const { height } = useWindowDimensions();
  const diameter =
    height < layout.shortHeight
      ? size.orbSmall
      : height < layout.roomyHeight
        ? size.orbCompact
        : size.orb;
  return (
    <Orb
      testID={testID}
      label={label}
      onPress={onPress}
      state={state}
      level={level}
      disabled={disabled}
      diameter={diameter}
    />
  );
}

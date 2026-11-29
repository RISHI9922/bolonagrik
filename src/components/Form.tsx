/** Form controls: text field, segmented control, option list and checkbox. */
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import type { TextInputProps } from 'react-native';

import { colors, fontFamily, radius, size, space, textLineHeight, type } from '@/theme/tokens';

import { Icon } from './Icon';
import type { IconName } from './Icon';
import { Txt } from './Txt';

export interface FieldProps extends TextInputProps {
  label: string;
  hint?: string;
  error?: string;
  /** A text area of about two lines instead of four. */
  compact?: boolean;
}

export function Field({
  label,
  hint,
  error,
  compact,
  multiline,
  style,
  value,
  ...props
}: FieldProps) {
  const [focused, setFocused] = useState(false);
  const { fontScale } = useWindowDimensions();
  return (
    <View style={styles.group}>
      <Txt variant="small" weight="semibold">
        {label}
      </Txt>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textMuted}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        value={value}
        {...props}
        onFocus={(event) => {
          setFocused(true);
          props.onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          props.onBlur?.(event);
        }}
        style={[
          styles.input,
          {
            fontFamily: fontFamily('body', 'regular', value || props.placeholder),
            lineHeight: textLineHeight('body', value || props.placeholder || ''),
          },
          // A minimum only: the box grows with its text, and with the text size.
          multiline && {
            minHeight: (compact ? size.textAreaSmall : size.textArea) * Math.min(fontScale, 2),
          },
          (focused || Boolean(error)) && styles.emphasised,
          style,
        ]}
      />
      {error ? (
        <View style={styles.errorLine}>
          <Icon name="warning" size={size.iconSmall} />
          <Txt variant="small" weight="semibold" accessibilityLiveRegion="polite" style={styles.fill}>
            {error}
          </Txt>
        </View>
      ) : null}
      {hint ? (
        <Txt variant="small" color={colors.textMuted}>
          {hint}
        </Txt>
      ) : null}
    </View>
  );
}

interface Option<T extends string> {
  value: T;
  label: string;
}

/** On the web, makes Space choose a radio button or tick a box, as it should. */
function spaceKey(choose: () => void): object {
  if (Platform.OS !== 'web') return {};
  return {
    onKeyDown: (event: { key: string; repeat?: boolean; preventDefault: () => void }) => {
      if (event.key !== ' ') return;
      event.preventDefault();
      if (!event.repeat) choose();
    },
  };
}

/** A single choice among two to four short options; wraps when they cannot share a line. */
export function Segmented<T extends string>({
  label,
  showLabel = true,
  options,
  value,
  onChange,
}: {
  label: string;
  showLabel?: boolean;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.group}>
      {showLabel ? (
        <Txt variant="small" weight="semibold">
          {label}
        </Txt>
      ) : null}
      <View style={styles.segments} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              testID={`choice-${option.value}`}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              aria-checked={selected}
              android_ripple={{ color: colors.ripple }}
              onPress={() => onChange(option.value)}
              {...spaceKey(() => onChange(option.value))}
              style={styles.segment}>
              <View style={[styles.pill, selected && styles.pillSelected]}>
                <Txt
                  variant="small"
                  weight="semibold"
                  center
                  color={selected ? colors.onInk : colors.ink}>
                  {option.label}
                </Txt>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Single choice from a longer list: tiles in two columns, or one when space is short. */
export function OptionList<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: (Option<T> & { icon: IconName })[];
  value: T;
  onChange: (value: T) => void;
}) {
  const { fontScale } = useWindowDimensions();
  return (
    <View style={styles.group}>
      <Txt variant="small" weight="semibold">
        {label}
      </Txt>
      <View style={styles.tiles} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              testID={`choice-${option.value}`}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              aria-checked={selected}
              android_ripple={{ color: colors.ripple }}
              onPress={() => onChange(option.value)}
              {...spaceKey(() => onChange(option.value))}
              style={[
                styles.tile,
                { flexBasis: size.tile * Math.min(fontScale, 2) },
                selected && styles.tileSelected,
              ]}>
              <Icon name={option.icon} size={size.iconSmall} color={colors.ink} />
              <Txt variant="small" weight={selected ? 'semibold' : 'regular'} style={styles.fill}>
                {option.label}
              </Txt>
              {selected ? <Icon name="check" size={size.iconSmall} color={colors.ink} /> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function Checkbox({
  label,
  checked,
  onChange,
  testID,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      aria-checked={checked}
      android_ripple={{ color: colors.ripple }}
      onPress={() => onChange(!checked)}
      {...spaceKey(() => onChange(!checked))}
      style={styles.checkRow}>
      <View style={[styles.box, checked && styles.boxChecked]}>
        {checked ? <Icon name="check" size={size.iconSmall - space.xs} color={colors.onInk} /> : null}
      </View>
      <Txt style={styles.fill}>{label}</Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  group: { gap: space.sm },
  input: {
    minHeight: size.input,
    borderWidth: size.hairline,
    borderColor: colors.controlBorder,
    borderRadius: radius.control,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    fontSize: type.body.fontSize,
    color: colors.ink,
    backgroundColor: colors.background,
  },
  // A dark edge marks the field being typed in, and one that needs correcting.
  emphasised: { borderColor: colors.ink },
  errorLine: { flexDirection: 'row', alignItems: 'flex-start', gap: space.xs },
  segments: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderRadius: radius.control,
    backgroundColor: colors.surface,
    paddingHorizontal: space.xs / 2,
  },
  segment: {
    flexGrow: 1,
    minWidth: size.touch,
    minHeight: size.touch,
    paddingHorizontal: space.xs / 2,
    paddingVertical: space.xs,
  },
  pill: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.small,
  },
  pillSelected: { backgroundColor: colors.ink },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: {
    flexGrow: 1,
    minHeight: size.touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.control,
    borderWidth: size.strong,
    borderColor: colors.divider,
  },
  tileSelected: { borderColor: colors.ink, backgroundColor: colors.surface },
  checkRow: {
    minHeight: size.touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.xs,
  },
  box: {
    width: size.checkbox,
    height: size.checkbox,
    borderRadius: radius.small - space.xs / 2,
    borderWidth: size.strong,
    borderColor: colors.controlBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxChecked: { backgroundColor: colors.ink, borderColor: colors.ink },
});

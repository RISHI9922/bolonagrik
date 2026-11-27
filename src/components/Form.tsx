/** Form controls: text field, segmented control, option list and checkbox. */
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import type { TextInputProps } from 'react-native';

import { colors, fontFamily, radius, size, space } from '@/theme/tokens';

import { Icon } from './Icon';
import type { IconName } from './Icon';
import { Txt } from './Txt';

export interface FieldProps extends TextInputProps {
  label: string;
  hint?: string;
  error?: string;
}

export function Field({ label, hint, error, multiline, style, value, ...props }: FieldProps) {
  const [focused, setFocused] = useState(false);
  const { fontScale } = useWindowDimensions();
  return (
    <View style={styles.group}>
      <Txt variant="label">{label}</Txt>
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
          { fontFamily: fontFamily('body', 'regular', value || props.placeholder) },
          // A text area keeps about four lines visible at larger text sizes.
          multiline && { minHeight: size.textArea * Math.min(fontScale, 2) },
          focused && styles.focused,
          error ? styles.invalid : null,
          style,
        ]}
      />
      {error ? (
        <View style={styles.errorLine}>
          <Icon name="warning" size={18} />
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

/** Equal-width single choice, for two to four short options. */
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
      {showLabel ? <Txt variant="label">{label}</Txt> : null}
      <View style={styles.segments} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((option, index) => {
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
                styles.segment,
                index > 0 && styles.segmentDivider,
                selected && styles.segmentSelected,
              ]}>
              <Txt variant="label" center color={selected ? colors.onInk : colors.ink}>
                {option.label}
              </Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Single choice from a longer list: one full-width row each. */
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
  return (
    <View style={styles.group}>
      <Txt variant="label">{label}</Txt>
      <View style={styles.list} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((option, index) => {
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
              style={[styles.option, index > 0 && styles.optionDivider, selected && styles.selected]}>
              <Icon name={option.icon} color={colors.ink} />
              <Txt weight={selected ? 'semibold' : 'regular'} style={styles.fill}>
                {option.label}
              </Txt>
              <View style={styles.mark}>
                {selected ? <Icon name="check" color={colors.ink} /> : null}
              </View>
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
      <View style={[styles.box, checked && styles.segmentSelected]}>
        {checked ? <Icon name="check" size={18} color={colors.onInk} /> : null}
      </View>
      <Txt style={styles.fill}>{label}</Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  group: { gap: space.sm },
  input: {
    minHeight: size.button,
    borderWidth: size.hairline,
    borderColor: colors.controlBorder,
    borderRadius: radius.control,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    fontSize: 16,
    lineHeight: 24,
    color: colors.ink,
    backgroundColor: colors.background,
  },
  focused: { borderColor: colors.ink, borderWidth: 2 },
  invalid: { borderColor: colors.ink, borderWidth: size.strong, borderStyle: 'dashed' },
  errorLine: { flexDirection: 'row', alignItems: 'flex-start', gap: space.xs },
  segments: {
    flexDirection: 'row',
    borderWidth: size.hairline,
    borderColor: colors.controlBorder,
    borderRadius: radius.control,
    overflow: 'hidden',
  },
  segment: {
    flex: 1,
    minHeight: size.touch,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xs,
    paddingVertical: space.sm,
  },
  segmentDivider: { borderLeftWidth: size.hairline, borderLeftColor: colors.controlBorder },
  segmentSelected: { backgroundColor: colors.ink, borderColor: colors.ink },
  list: {
    borderWidth: size.hairline,
    borderColor: colors.controlBorder,
    borderRadius: radius.control,
    overflow: 'hidden',
  },
  option: {
    minHeight: size.button,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  optionDivider: { borderTopWidth: size.hairline, borderTopColor: colors.divider },
  selected: { backgroundColor: colors.selected },
  mark: { width: size.icon, alignItems: 'center' },
  checkRow: {
    minHeight: size.touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  box: {
    width: size.icon,
    height: size.icon,
    borderWidth: 2,
    borderColor: colors.ink,
    borderRadius: space.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

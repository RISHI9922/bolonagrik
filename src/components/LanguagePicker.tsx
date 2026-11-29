/** Every way of choosing a language, all driven by the shared registry. */
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import {
  AVAILABLE_LANGUAGES,
  PLANNED_LANGUAGES,
  isAvailable,
  nativeName,
} from '@shared/languages';

import { usePreferences } from '@/state/preferences';
import { colors, radius, size, space } from '@/theme/tokens';

import { Segmented } from './Form';
import { Icon } from './Icon';
import { Txt } from './Txt';

/** The always-visible switch between the languages the app ships. */
export function LanguageSwitcher() {
  const { language, setLanguage, t } = usePreferences();
  return (
    <Segmented
      label={t('language')}
      showLabel={false}
      options={AVAILABLE_LANGUAGES.map((item) => ({
        value: item.code as typeof language,
        label: item.nativeName,
      }))}
      value={language}
      onChange={setLanguage}
    />
  );
}

/** App-bar button showing the current language and opening the full list. */
export function LanguageButton({ disabled }: { disabled?: boolean }) {
  const { language, t } = usePreferences();
  return (
    <Pressable
      testID="language-button"
      accessibilityRole="button"
      accessibilityLabel={`${t('language')}: ${nativeName(language)}`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => router.push('/language')}
      style={({ pressed }) => [styles.button, (disabled || pressed) && styles.disabled]}>
      <View style={styles.pill}>
        <Icon name="language" size={size.iconSmall - space.xs} color={colors.ink} />
        <Txt variant="small" weight="semibold">
          {nativeName(language)}
        </Txt>
      </View>
    </Pressable>
  );
}

/**
 * Selectable languages first. The other scheduled languages are listed as not
 * yet available, and cannot be chosen.
 */
export function LanguageList() {
  const { language, setLanguage, t } = usePreferences();
  return (
    <View style={styles.all}>
      <View style={styles.choices} accessibilityRole="radiogroup" accessibilityLabel={t('language')}>
        {AVAILABLE_LANGUAGES.map((item) => {
          const selected = item.code === language;
          return (
            <Pressable
              key={item.code}
              testID={`lang-${item.code}`}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              aria-checked={selected}
              android_ripple={{ color: colors.ripple }}
              onPress={() => isAvailable(item.code) && setLanguage(item.code)}
              style={[styles.row, selected && styles.selected]}>
              <View style={styles.names}>
                <Txt variant="label">{item.nativeName}</Txt>
                {item.nativeName === item.englishName ? null : (
                  <Txt variant="small" color={selected ? colors.ink : colors.textMuted}>
                    {item.englishName}
                  </Txt>
                )}
              </View>
              <View style={styles.mark}>
                {selected ? (
                  <Icon name="checkCircle" size={size.iconSmall} color={colors.ink} />
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>

      <View>
        <Txt variant="small" weight="semibold">
          {t('plannedLanguages')}
        </Txt>
        <Txt variant="caption" color={colors.textMuted}>
          {t('plannedNote')}
        </Txt>
        <View style={styles.planned} testID="planned-languages">
          {PLANNED_LANGUAGES.map((item) => (
            <View key={item.code} style={styles.plannedItem}>
              {/* Right-to-left names still line up with their English names. */}
              <Txt variant="small" style={styles.plannedName}>
                {item.nativeName}
              </Txt>
              <Txt variant="caption" color={colors.textMuted}>
                {item.englishName}
              </Txt>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: space.xl },
  button: { minHeight: size.touch, minWidth: size.touch, justifyContent: 'center' },
  pill: {
    minHeight: size.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderWidth: size.hairline,
    borderColor: colors.divider,
    borderRadius: radius.full,
  },
  disabled: { opacity: 0.4 },
  choices: { gap: space.sm },
  row: {
    minHeight: size.touch + space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.control,
    borderWidth: size.strong,
    borderColor: colors.divider,
  },
  selected: { borderColor: colors.ink, backgroundColor: colors.surface },
  names: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md },
  mark: { width: size.iconSmall },
  planned: { flexDirection: 'row', flexWrap: 'wrap', paddingTop: space.sm },
  plannedItem: { width: '50%', paddingVertical: space.xs, paddingRight: space.sm },
  plannedName: { textAlign: 'left' },
});

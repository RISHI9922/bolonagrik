/** First launch: choose a language before anything else. */
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AVAILABLE_LANGUAGES } from '@shared/languages';

import { Brand } from '@/components/Brand';
import { Button } from '@/components/Button';
import { LanguageList } from '@/components/LanguagePicker';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { STRINGS } from '@/i18n/strings';
import type { Language } from '@shared/complaint';
import { usePreferences } from '@/state/preferences';
import { colors, size, space } from '@/theme/tokens';

export default function WelcomeScreen() {
  const { language, finishWelcome, t } = usePreferences();

  function proceed() {
    finishWelcome();
    router.replace('/');
  }

  return (
    <Screen footer={<Button testID="welcome-continue" label={t('continue')} onPress={proceed} />}>
      <View style={styles.brand}>
        <Brand height={size.logoLarge} />
        <Txt variant="small" color={colors.textMuted}>
          बोलो नागरिक
        </Txt>
      </View>
      {/* Asked in every available language, since none has been chosen yet. */}
      <View style={styles.heading}>
        <Txt variant="title">{STRINGS[language].chooseLanguage}</Txt>
        {AVAILABLE_LANGUAGES.filter((item) => item.code !== language).map((item) => (
          <Txt key={item.code} variant="small" color={colors.textMuted}>
            {STRINGS[item.code as Language].chooseLanguage}
          </Txt>
        ))}
      </View>
      <LanguageList />
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { gap: space.sm, paddingTop: space.sm },
  heading: { gap: space.xs },
});

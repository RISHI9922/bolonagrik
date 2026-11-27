/** First launch: choose a language before anything else. */
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AVAILABLE_LANGUAGES } from '@shared/languages';

import { Button } from '@/components/Button';
import { LanguageList } from '@/components/LanguagePicker';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { STRINGS } from '@/i18n/strings';
import type { Language } from '@shared/complaint';
import { usePreferences } from '@/state/preferences';
import { colors, space } from '@/theme/tokens';

export default function WelcomeScreen() {
  const { language, finishWelcome, t } = usePreferences();

  function proceed() {
    finishWelcome();
    router.replace('/');
  }

  return (
    <Screen footer={<Button testID="welcome-continue" label={t('continue')} onPress={proceed} />}>
      <View style={styles.heading}>
        <Txt variant="caption" color={colors.textMuted}>
          BoloNagrik · बोलो नागरिक
        </Txt>
        {/* Asked in every available language, since none has been chosen yet. */}
        {AVAILABLE_LANGUAGES.map((item) => (
          <Txt
            key={item.code}
            variant={item.code === language ? 'title' : 'body'}
            color={item.code === language ? colors.ink : colors.textMuted}>
            {STRINGS[item.code as Language].chooseLanguage}
          </Txt>
        ))}
      </View>
      <LanguageList />
    </Screen>
  );
}

const styles = StyleSheet.create({ heading: { gap: space.xs } });

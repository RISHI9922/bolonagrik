/** Language choice, opened over whatever the citizen was doing. Nothing is lost. */
import { Button } from '@/components/Button';
import { LanguageList } from '@/components/LanguagePicker';
import { Screen, goBack } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { usePreferences } from '@/state/preferences';
import { colors } from '@/theme/tokens';

export default function LanguageScreen() {
  const { t } = usePreferences();
  return (
    <Screen
      back
      title={t('chooseLanguage')}
      footer={<Button testID="language-done" label={t('done')} onPress={goBack} />}>
      <Txt variant="small" color={colors.textMuted}>
        {t('languageTesting')}
      </Txt>
      <LanguageList />
    </Screen>
  );
}

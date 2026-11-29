import { router } from 'expo-router';

import { nativeName } from '@shared/languages';

import { Screen } from '@/components/Screen';
import { ListRow, Section, ToggleRow } from '@/components/Surface';
import { Txt } from '@/components/Txt';
import { COPY, features } from '@/platform/features';
import { usePreferences } from '@/state/preferences';
import { colors } from '@/theme/tokens';

export default function SettingsScreen() {
  const { language, speechHints, toggleSpeechHints, t } = usePreferences();
  return (
    <Screen tab title={t('tabSettings')}>
      <ListRow
        testID="settings-language"
        icon="language"
        title={t('language')}
        detail={nativeName(language)}
        onPress={() => router.push('/language')}
      />
      <Section title={t('speechSetting')} rule={false}>
        <Txt>{nativeName(language)}</Txt>
        <Txt variant="small" color={colors.textMuted}>
          {t('speechSettingNote')}
        </Txt>
        {features.speechHints ? (
          <ToggleRow
            testID="settings-speech-hints"
            icon="mic"
            title={t('hintsSetting')}
            detail={`${t(speechHints ? 'on' : 'off')} · ${t('hintsNote')}`}
            value={speechHints}
            onToggle={toggleSpeechHints}
          />
        ) : null}
      </Section>
      <Section title={t('privacy')}>
        <Txt variant="small">{t(COPY.micNotice)}</Txt>
        {features.autoLocate ? <Txt variant="small">{t('privacyPhotosLocation')}</Txt> : null}
        {features.openSettings ? (
          <ListRow icon="settings" title={t('openSettings')} onPress={features.openSettings} />
        ) : null}
      </Section>
      <Section title={t('about')} rule={!features.openSettings}>
        <Txt variant="small">{t('demoBanner')}</Txt>
        <Txt variant="small" color={colors.textMuted}>
          {t(COPY.savedNote)}
        </Txt>
      </Section>
    </Screen>
  );
}

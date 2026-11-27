import { router } from 'expo-router';

import { nativeName } from '@shared/languages';

import { Screen } from '@/components/Screen';
import { ListRow, Section } from '@/components/Surface';
import { Txt } from '@/components/Txt';
import { COPY, features } from '@/platform/features';
import { usePreferences } from '@/state/preferences';
import { colors } from '@/theme/tokens';

export default function SettingsScreen() {
  const { language, t } = usePreferences();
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
      </Section>
      <Section title={t('privacy')}>
        <Txt variant="small">{t(COPY.micNotice)}</Txt>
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

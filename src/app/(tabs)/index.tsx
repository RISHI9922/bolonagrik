import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { SPEECH_LOCALES } from '@shared/complaint';
import { nativeName } from '@shared/languages';
import { SAMPLES } from '@shared/samples';

import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/Dialog';
import { LanguageSwitcher } from '@/components/LanguagePicker';
import { Screen } from '@/components/Screen';
import { ListRow, Notice } from '@/components/Surface';
import { Txt } from '@/components/Txt';
import { MicButton } from '@/components/Voice';
import { STRINGS } from '@/i18n/strings';
import { useDraft } from '@/state/draft';
import { usePreferences } from '@/state/preferences';
import { colors, layout, radius, size, space } from '@/theme/tokens';

export default function HomeScreen() {
  const { language, welcomed, t } = usePreferences();
  const { draft, start, clear } = useDraft();
  const { width, height } = useWindowDimensions();
  const [showSamples, setShowSamples] = useState(false);
  /** An action waiting for permission to discard the unsent report. */
  const [pending, setPending] = useState<(() => void) | null>(null);

  if (!welcomed) return <Redirect href="/welcome" />;

  // Landscape phones put the words and the microphone side by side.
  const wide = width > height && height < layout.compactHeight;
  const unsent = Boolean(draft?.transcript.trim());
  // The tagline is always bilingual: English plus Hindi, or the chosen language.
  const secondTagline = STRINGS[language === 'en' ? 'hi' : language].tagline;

  /** Starting something new never silently throws away the citizen's words. */
  function guard(action: () => void) {
    if (unsent) setPending(() => action);
    else action();
  }

  function typeComplaint() {
    start({ inputMethod: 'typed' });
    router.push('/transcript');
  }

  function pickSample(sample: (typeof SAMPLES)[number]) {
    start({
      inputMethod: 'sample',
      originalTranscript: sample.text,
      recognitionLocale: SPEECH_LOCALES[sample.language],
    });
    router.push('/transcript');
  }

  return (
    <Screen
      tab
      header={
        <View style={styles.header}>
          <View style={styles.brand}>
            <Txt variant="heading">BoloNagrik</Txt>
            <Txt variant="caption" color={colors.textMuted}>
              बोलो नागरिक
            </Txt>
          </View>
          <LanguageSwitcher />
        </View>
      }>
      {unsent ? (
        <View style={styles.draft} testID="draft-banner">
          <Txt variant="label">{t('draftTitle')}</Txt>
          <Txt variant="small" color={colors.textMuted} numberOfLines={2}>
            {draft!.transcript}
          </Txt>
          <View style={styles.draftActions}>
            <Button
              testID="draft-continue"
              grow
              variant="secondary"
              label={t('draftContinue')}
              onPress={() => router.push('/transcript')}
            />
            <Button
              testID="draft-discard"
              variant="text"
              label={t('draftDiscard')}
              onPress={() => setPending(() => () => undefined)}
            />
          </View>
        </View>
      ) : null}

      <View style={[styles.hero, wide && styles.heroWide]}>
        <View style={[styles.tagline, wide && styles.half]}>
          <Txt variant={height < layout.compactHeight + 120 ? 'title' : 'display'} center>
            Your Voice. Your City.
          </Txt>
          <Txt center color={colors.textMuted}>
            {secondTagline}
          </Txt>
        </View>
        <View style={[styles.voice, wide && styles.half]}>
          <MicButton testID="home-mic" label={t('reportByVoice')} onPress={() => router.push('/record')} />
          <Txt variant="heading" center accessibilityRole="text">
            {t('reportByVoice')}
          </Txt>
          <Txt variant="small" center color={colors.textMuted}>
            {t('homeExamples')}
          </Txt>
        </View>
      </View>

      <Notice testID="demo-banner">{t('demoShort')}</Notice>

      <View>
        <ListRow
          testID="type-instead"
          icon="keyboard"
          title={t('typeInstead')}
          onPress={() => guard(typeComplaint)}
        />
        <ListRow
          testID="try-sample"
          icon="sample"
          title={t('trySample')}
          expanded={showSamples}
          onPress={() => setShowSamples((open) => !open)}
        />
      </View>

      {showSamples ? (
        <View style={styles.samples}>
          <Notice tone="warning">{t('samplesNote')}</Notice>
          {SAMPLES.map((sample) => (
            <ListRow
              key={sample.id}
              testID={`sample-${sample.id}`}
              icon="sample"
              title={`${nativeName(sample.language)} · ${t(sample.category)}`}
              detail={sample.text}
              onPress={() => guard(() => pickSample(sample))}
            />
          ))}
        </View>
      ) : null}

      <ConfirmDialog
        visible={pending !== null}
        title={t('discardTitle')}
        message={t('discardMessage')}
        keepLabel={t('keepDraft')}
        replaceLabel={t('discardConfirm')}
        onKeep={() => setPending(null)}
        onReplace={() => {
          const action = pending;
          setPending(null);
          clear();
          action?.();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: space.md, paddingTop: space.md },
  brand: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.sm },
  draft: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.control,
    borderWidth: size.hairline,
    borderColor: colors.controlBorder,
  },
  draftActions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  hero: { gap: space.xl, paddingVertical: space.lg },
  heroWide: { flexDirection: 'row', alignItems: 'center' },
  half: { flex: 1 },
  tagline: { gap: space.xs },
  voice: { alignItems: 'center', gap: space.sm },
  samples: { gap: space.sm },
});

import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { SPEECH_LOCALES } from '@shared/complaint';
import { nativeName } from '@shared/languages';
import { SAMPLES } from '@shared/samples';

import { Brand } from '@/components/Brand';
import { Button, ButtonRow } from '@/components/Button';
import { ConfirmDialog } from '@/components/Dialog';
import { LanguageSwitcher } from '@/components/LanguagePicker';
import { Screen } from '@/components/Screen';
import { Card, ListRow, Note, Notice } from '@/components/Surface';
import { Txt } from '@/components/Txt';
import { MicButton } from '@/components/Voice';
import { STRINGS } from '@/i18n/strings';
import { useDraft } from '@/state/draft';
import { usePreferences } from '@/state/preferences';
import { colors, layout, space } from '@/theme/tokens';

export default function HomeScreen() {
  const { language, welcomed, t } = usePreferences();
  const { draft, start, discard } = useDraft();
  const { width, height } = useWindowDimensions();
  const [showSamples, setShowSamples] = useState(false);
  /** An action waiting for permission to discard the unsent report. */
  const [pending, setPending] = useState<(() => void) | null>(null);

  if (!welcomed) return <Redirect href="/welcome" />;

  // Landscape phones put the words and the microphone side by side.
  const wide = width > height && height < layout.compactHeight;
  const photoCount = draft?.photos.length ?? 0;
  const hasWords = Boolean(draft?.transcript.trim());
  // Words or photos that have not been saved yet.
  const unsent = hasWords || photoCount > 0;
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
          <Brand />
          <LanguageSwitcher />
        </View>
      }>
      {unsent ? (
        <Card testID="draft-banner">
          <View>
            <Txt variant="label">{t('draftTitle')}</Txt>
            {hasWords ? (
              <Txt variant="small" color={colors.textMuted} numberOfLines={2}>
                {draft!.transcript}
              </Txt>
            ) : null}
            {photoCount ? (
              <Txt variant="small" color={colors.textMuted}>
                {t('photoCount', { n: photoCount })}
              </Txt>
            ) : null}
          </View>
          <ButtonRow>
            <Button
              testID="draft-continue"
              grow
              variant="secondary"
              label={t('draftContinue')}
              onPress={() => router.push(hasWords ? '/transcript' : '/record')}
            />
            <Button
              testID="draft-discard"
              variant="text"
              label={t('draftDiscard')}
              onPress={() => setPending(() => () => undefined)}
            />
          </ButtonRow>
        </Card>
      ) : null}

      <View style={[styles.hero, wide && styles.heroWide]}>
        <View style={[styles.tagline, wide && styles.half]}>
          <Txt variant="title" center>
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

      <ButtonRow>
        <Button
          testID="type-instead"
          grow="wide"
          variant="secondary"
          icon="keyboard"
          label={t('typeInstead')}
          onPress={() => guard(typeComplaint)}
        />
        <Button
          testID="try-sample"
          grow="wide"
          variant="secondary"
          icon="sample"
          label={t('trySample')}
          aria-expanded={showSamples}
          onPress={() => setShowSamples((open) => !open)}
        />
      </ButtonRow>

      {showSamples ? (
        <View style={styles.samples}>
          <Notice tone="warning">{t('samplesNote')}</Notice>
          <View>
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
        </View>
      ) : null}

      <Note testID="demo-banner">{t('demoShort')}</Note>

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
          discard();
          action?.();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: space.md, paddingTop: space.md },
  hero: { gap: space.lg, paddingVertical: space.sm },
  heroWide: { flexDirection: 'row', alignItems: 'center' },
  half: { flex: 1 },
  tagline: { gap: space.xs },
  voice: { alignItems: 'center', gap: space.sm },
  samples: { gap: space.md },
});

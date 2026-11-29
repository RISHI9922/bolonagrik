import { Redirect, router } from 'expo-router';
import { useState } from 'react';

import { LIMITS } from '@shared/complaint';
import { nativeName } from '@shared/languages';

import { AudioPlayer } from '@/components/AudioPlayer';
import { Button } from '@/components/Button';
import { Field } from '@/components/Form';
import { PlaceSuggestions } from '@/components/PlaceSuggestions';
import { Screen } from '@/components/Screen';
import { Detail, Notice, Section } from '@/components/Surface';
import { useDraft } from '@/state/draft';
import { usePreferences } from '@/state/preferences';

export default function TranscriptScreen() {
  const { t } = usePreferences();
  const { draft, update, confirm } = useDraft();
  const [attempted, setAttempted] = useState(false);

  if (!draft) return <Redirect href="/" />;

  const typed = draft.inputMethod === 'typed';
  const tooShort = draft.transcript.trim().length < LIMITS.transcriptMin;
  const locale = draft.recognitionLocale?.slice(0, 2);

  const change = (transcript: string) =>
    update({
      transcript,
      transcriptConfirmed: false,
      detailsConfirmed: false,
      locationConfirmed: false,
    });

  function proceed() {
    setAttempted(true);
    if (tooShort) return;
    confirm();
    router.push('/details');
  }

  return (
    <Screen
      back
      language
      step={1}
      title={t(typed ? 'typeTitle' : 'transcriptTitle')}
      footer={
        <>
          <Button testID="confirm-transcript" label={t('confirmTranscript')} onPress={proceed} />
          <Button
            testID="record-again"
            variant="text"
            icon="mic"
            label={t(typed ? 'reportByVoice' : 'restart')}
            // The recording screen asks before anything here is replaced.
            onPress={() => router.replace('/record')}
          />
        </>
      }>
      {draft.inputMethod === 'sample' ? (
        <Notice testID="sample-label" tone="warning">
          {t('sampleLabel')}
        </Notice>
      ) : null}

      <Field
        testID="transcript-input"
        label={t('yourText')}
        hint={t('editHint')}
        error={attempted && tooShort ? t('tooShort') : undefined}
        multiline
        autoFocus={typed}
        maxLength={LIMITS.transcriptMax}
        value={draft.transcript}
        onChangeText={change}
      />
      {draft.inputMethod === 'speech' ? (
        <PlaceSuggestions transcript={draft.transcript} onChange={change} />
      ) : null}

      {draft.audioUrl ? (
        <Section title={t('yourRecording')}>
          <AudioPlayer uri={draft.audioUrl} label={t('yourRecording')} />
        </Section>
      ) : null}

      {draft.originalTranscript ? (
        <Section title={t('originalTranscript')}>
          <Detail
            label={`${t('recognitionLanguage')}: ${locale ? nativeName(locale) : t('none')}`}
            value={draft.originalTranscript}
          />
        </Section>
      ) : null}
    </Screen>
  );
}

import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { nativeName } from '@shared/languages';

import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/Dialog';
import { Screen, goBack } from '@/components/Screen';
import { Notice, Section } from '@/components/Surface';
import { Txt } from '@/components/Txt';
import { MicButton } from '@/components/Voice';
import type { StringKey } from '@/i18n/strings';
import { COPY, features } from '@/platform/features';
import { useDraft } from '@/state/draft';
import { usePreferences } from '@/state/preferences';
import { colors, radius, space } from '@/theme/tokens';
import { MAX_RECORDING_SECONDS } from '@/voice/types';
import type { CaptureError, CaptureStatus, RecognitionError } from '@/voice/types';
import { useVoiceCapture } from '@/voice/use-voice-capture';

const ERRORS: Record<CaptureError, StringKey> = {
  permission: COPY.micPermission,
  'no-microphone': 'errNoMic',
  unsupported: COPY.micUnsupported,
  audio: 'errAudio',
};

const RECOGNITION_ERRORS: Record<RecognitionError, StringKey> = {
  network: COPY.speechNetwork,
  language: 'errLanguage',
  service: COPY.speechService,
  other: 'errRecognition',
};

const STATUS: Record<CaptureStatus, StringKey> = {
  idle: 'notRecording',
  requesting: 'requestingMic',
  recording: 'recording',
  finishing: 'finishing',
  done: 'notRecording',
  error: 'notRecording',
};

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export default function RecordScreen() {
  const { language, speechLocale, t } = usePreferences();
  const { draft, start: startDraft } = useDraft();
  const capture = useVoiceCapture();
  const { start, status, result, recognitionSupported } = capture;
  const [confirming, setConfirming] = useState(false);
  const recording = status === 'recording';
  const busy = status === 'requesting' || status === 'finishing';
  const active = recording || busy;
  const existing = Boolean(draft?.transcript.trim());

  useEffect(() => {
    if (!result) return;
    if (result.transcript) {
      startDraft({
        inputMethod: 'speech',
        originalTranscript: result.transcript,
        recognitionLocale: result.locale,
        audioUrl: result.audioUrl,
      });
    } else if (!recognitionSupported && !existing) {
      // Nothing can transcribe here, so go on to typing with the recording to hand.
      startDraft({ inputMethod: 'typed', audioUrl: result.audioUrl });
    } else return;
    router.replace('/transcript');
    // Only a new result moves on; the draft it replaces is read once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result, recognitionSupported, startDraft]);

  /** The only way the microphone opens: an explicit tap on this screen. */
  function press() {
    if (recording) capture.stop();
    else if (existing) setConfirming(true);
    else start(speechLocale);
  }

  /** Switches to typing without losing anything already written or heard. */
  function typeInstead() {
    const heard = [capture.finalText, capture.interimText].filter(Boolean).join(' ').trim();
    capture.cancel();
    if (!existing) {
      startDraft(
        heard
          ? { inputMethod: 'speech', originalTranscript: heard, recognitionLocale: speechLocale }
          : { inputMethod: 'typed', audioUrl: result?.audioUrl },
      );
    }
    router.replace('/transcript');
  }

  const captured = capture.finalText || capture.interimText;
  const nothingHeard = status === 'done' && !result?.transcript && recognitionSupported;
  const attempted = status === 'done' || status === 'error';
  const action: StringKey = recording ? 'stop' : attempted ? 'retry' : 'startSpeakingNow';
  const unavailable = !recognitionSupported || capture.error === 'unsupported';
  const measured = recording && (capture.keepsAudio || capture.levels.length > 0);

  return (
    <Screen
      back
      language={active ? 'disabled' : true}
      step={1}
      title={t('recordTitle')}
      footer={
        <View style={styles.row}>
          <Button
            testID="cancel-recording"
            grow
            variant="secondary"
            label={t('cancel')}
            onPress={() => {
              capture.cancel();
              goBack();
            }}
          />
          <Button
            testID="type-instead"
            grow
            variant={unavailable ? 'primary' : 'secondary'}
            icon="keyboard"
            label={t('typeInstead')}
            disabled={status === 'finishing'}
            onPress={typeInstead}
          />
        </View>
      }>
      {/* The microphone comes first, so it stays in view at every text size. */}
      <View style={styles.stage}>
        {/* Marked as a meter only while real input levels are arriving. */}
        <View testID={measured ? 'level-meter' : undefined}>
          <MicButton
            testID={recording ? 'stop-recording' : 'record-mic'}
            state={recording ? 'listening' : busy ? 'processing' : 'idle'}
            level={measured ? capture.levels.at(-1) : undefined}
            disabled={busy}
            label={t(action)}
            onPress={press}
          />
        </View>
        <Txt variant="label" center>
          {t(action)}
        </Txt>
        <View style={styles.status} accessibilityLiveRegion="polite">
          {recording ? <View style={styles.dot} /> : null}
          {/* Quiet until the microphone has been used, so the action reads first. */}
          <Txt
            testID="capture-status"
            variant={status === 'idle' ? 'small' : 'heading'}
            color={status === 'idle' ? colors.textMuted : colors.ink}
            accessibilityRole="text">
            {t(STATUS[status])}
          </Txt>
        </View>
        {status === 'idle' ? null : (
          <Txt testID="duration" variant="small" color={colors.textMuted}>
            {clock(capture.elapsedSeconds)} / {clock(MAX_RECORDING_SECONDS)}
          </Txt>
        )}
        {status === 'idle' ? (
          <Txt variant="small" center color={colors.textMuted}>
            {t('micIdleHint')}
          </Txt>
        ) : null}
      </View>

      {/* Guidance makes way for the live words while the microphone is open. */}
      <View style={styles.intro}>
        {active ? null : (
          <Txt color={colors.textMuted} center>
            {t('recordHint')}
          </Txt>
        )}
        <Txt testID="speech-language" variant="small" color={colors.textMuted} center>
          {t('speechFollows', { name: nativeName(language) })}
        </Txt>
      </View>

      {capture.error ? (
        <View style={styles.problem}>
          <Notice testID="capture-error" tone="error">
            {t(ERRORS[capture.error])}
          </Notice>
          {capture.error === 'permission' && features.openSettings ? (
            <Button
              testID="open-settings"
              variant="secondary"
              icon="settings"
              label={t('openSettings')}
              onPress={features.openSettings}
            />
          ) : null}
        </View>
      ) : null}
      {!recognitionSupported ? <Notice tone="warning">{t(COPY.noRecognition)}</Notice> : null}
      {capture.recognitionError ? (
        <Notice testID="recognition-error" tone="warning">
          {t(RECOGNITION_ERRORS[capture.recognitionError])}
        </Notice>
      ) : null}
      {nothingHeard ? (
        <Notice testID="no-words" tone="warning">
          {t('noWords')}
        </Notice>
      ) : null}

      {recognitionSupported && (active || captured) ? (
        <Section title={t('liveTranscript')}>
          <Txt testID="live-transcript" accessibilityLiveRegion="polite">
            {captured ? `${capture.finalText} ${capture.interimText}`.trim() : t('listening')}
          </Txt>
        </Section>
      ) : null}

      <Txt variant="caption" color={colors.textMuted}>
        {t(COPY.micNotice)}
      </Txt>

      <ConfirmDialog
        visible={confirming}
        title={t('replaceTitle')}
        message={t('replaceMessage')}
        keepLabel={t('keepText')}
        replaceLabel={t('replaceConfirm')}
        onKeep={() => {
          setConfirming(false);
          router.replace('/transcript');
        }}
        onReplace={() => {
          setConfirming(false);
          start(speechLocale);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.sm },
  intro: { gap: space.xs },
  stage: { alignItems: 'center', gap: space.sm, paddingVertical: space.sm },
  status: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: {
    width: space.md,
    height: space.md,
    borderRadius: radius.full,
    backgroundColor: colors.ink,
  },
  problem: { gap: space.sm },
});

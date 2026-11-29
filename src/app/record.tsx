import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { civicHints } from '@shared/hints';
import { nativeName } from '@shared/languages';

import { Button, ButtonRow } from '@/components/Button';
import { ConfirmDialog } from '@/components/Dialog';
import { PhotoEvidence } from '@/components/PhotoEvidence';
import { Screen, goBack } from '@/components/Screen';
import { Card, Notice } from '@/components/Surface';
import { Txt } from '@/components/Txt';
import { MicButton } from '@/components/Voice';
import type { StringKey } from '@/i18n/strings';
import { canAttach } from '@/platform/attachments';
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

/** One line under the microphone says what it is doing now. */
const STATUS: Record<CaptureStatus, StringKey> = {
  idle: 'micIdleHint',
  requesting: 'requestingMic',
  recording: 'recording',
  finishing: 'finishing',
  done: 'recordingStopped',
  error: 'notRecording',
};

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export default function RecordScreen() {
  const { language, speechLocale, speechHints, t } = usePreferences();
  const { draft, start: startDraft } = useDraft();
  const capture = useVoiceCapture();
  const { start, status, result, recognitionSupported } = capture;
  const [confirming, setConfirming] = useState(false);
  const [attaching, setAttaching] = useState(false);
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

  const listen = () => start(speechLocale, speechHints ? civicHints(speechLocale) : undefined);

  /** The only way the microphone opens: an explicit tap on this screen. */
  function press() {
    if (recording) capture.stop();
    else if (existing) setConfirming(true);
    else listen();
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
        <ButtonRow>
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
            label={t('typeInstead')}
            disabled={status === 'finishing'}
            onPress={typeInstead}
          />
        </ButtonRow>
      }>
      {/* The microphone comes first, so it stays in view at every text size. */}
      <View style={styles.stage}>
        {/* Marked as a meter only while real input levels are arriving. */}
        <View testID={measured ? 'level-meter' : undefined}>
          <MicButton
            testID={recording ? 'stop-recording' : 'record-mic'}
            state={recording ? 'listening' : busy ? 'processing' : 'idle'}
            level={measured ? capture.levels.at(-1) : undefined}
            disabled={busy || attaching}
            label={t(action)}
            onPress={press}
          />
        </View>
        {/* While starting or finishing, the line below is the only message. */}
        {busy ? null : (
          <Txt variant="heading" center accessibilityRole="text">
            {t(action)}
          </Txt>
        )}
        <View style={styles.status} accessibilityLiveRegion="polite">
          {recording ? <View style={styles.dot} /> : null}
          {busy ? <ActivityIndicator size="small" color={colors.ink} /> : null}
          {status === 'done' ? <View style={styles.square} /> : null}
          <Txt
            testID="capture-status"
            variant="small"
            weight={status === 'idle' ? 'regular' : 'semibold'}
            color={status === 'idle' ? colors.textMuted : colors.ink}
            center
            style={styles.statusText}>
            {t(STATUS[status])}
          </Txt>
          {status === 'idle' ? null : (
            <Txt testID="duration" variant="small" color={colors.textMuted}>
              {clock(capture.elapsedSeconds)} / {clock(MAX_RECORDING_SECONDS)}
            </Txt>
          )}
        </View>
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
      {/* Not repeated under an error that has just said the same thing. */}
      {!recognitionSupported && capture.error !== 'unsupported' ? (
        <Notice tone="warning">{t(COPY.noRecognition)}</Notice>
      ) : null}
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

      {/* The words as they arrive, right under the microphone. */}
      {recognitionSupported && (active || captured) ? (
        <Card>
          <Txt variant="small" weight="semibold">
            {t('liveTranscript')}
          </Txt>
          <Txt testID="live-transcript" accessibilityLiveRegion="polite">
            {captured ? `${capture.finalText} ${capture.interimText}`.trim() : t('listening')}
          </Txt>
        </Card>
      ) : null}

      {/* Guidance, in one place; it makes way for the live words while listening. */}
      <View style={styles.guide}>
        {active ? null : (
          <Txt variant="small" center>
            {t('recordHint')}
          </Txt>
        )}
        <Txt testID="speech-language" variant="caption" color={colors.textMuted} center>
          {t('speechFollows', { name: nativeName(language) })}
        </Txt>
      </View>

      {/* The camera would interrupt listening, so photos wait until the microphone is closed. */}
      {canAttach && !active ? <PhotoEvidence onBusyChange={setAttaching} /> : null}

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
          listen();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  guide: { gap: space.xs },
  stage: { alignItems: 'center', gap: space.sm },
  status: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  statusText: { flexShrink: 1 },
  // A round dot while listening and a square once stopped, so they differ by shape.
  dot: {
    width: space.sm,
    height: space.sm,
    borderRadius: radius.full,
    backgroundColor: colors.ink,
  },
  square: { width: space.sm, height: space.sm, backgroundColor: colors.ink },
  problem: { gap: space.sm },
});

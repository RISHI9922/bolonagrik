import { Redirect, router } from 'expo-router';
import { useRef, useState } from 'react';
import { Image, StyleSheet } from 'react-native';

import type { ComplaintInput, Language } from '@shared/complaint';

import { ApiError, api } from '@/api/client';
import { errorMessage } from '@/api/error-message';
import { AudioPlayer } from '@/components/AudioPlayer';
import { Button } from '@/components/Button';
import { INPUT_LABELS, SeverityText, formatCoordinates } from '@/components/Complaint';
import { Checkbox } from '@/components/Form';
import { Screen } from '@/components/Screen';
import { Detail, Notice, Section } from '@/components/Surface';
import { canPickPhoto, pickPhoto } from '@/platform/photo';
import { COPY } from '@/platform/features';
import { useDraft } from '@/state/draft';
import type { Draft } from '@/state/draft';
import { usePreferences } from '@/state/preferences';
import { radius, space } from '@/theme/tokens';

/** Only called after all three confirmations have been given. */
function toInput(draft: Draft, interfaceLanguage: Language): ComplaintInput {
  return {
    clientRequestId: draft.clientRequestId,
    interfaceLanguage,
    recognitionLocale: draft.recognitionLocale,
    detectedLanguage: null,
    inputMethod: draft.inputMethod,
    originalTranscript: draft.originalTranscript,
    confirmedTranscript: draft.transcript,
    description: draft.description.trim(),
    category: draft.category,
    severity: draft.severity,
    suggestedCategory: draft.suggestion!.category,
    suggestedSeverity: draft.suggestion!.severity,
    location: draft.location,
    evidence: draft.evidence,
    consent: { transcriptConfirmed: true, locationConfirmed: true, submitConfirmed: true },
  };
}

export default function ReviewScreen() {
  const { language, t } = usePreferences();
  const { draft, update } = useDraft();
  const [consent, setConsent] = useState(false);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const [photoFailed, setPhotoFailed] = useState(false);
  const inFlight = useRef(false);

  const ready = draft?.transcriptConfirmed && draft.detailsConfirmed && draft.locationConfirmed;
  if (!draft || !ready) return <Redirect href="/" />;

  const { location, evidence } = draft;
  const ticketId = failure instanceof ApiError ? failure.details?.ticketId : undefined;
  // Without a reply the outcome is unknown; a rejection means it was not saved.
  const rejected = failure instanceof ApiError && failure.status >= 400;

  async function addPhoto() {
    setPhotoFailed(false);
    try {
      const picked = await pickPhoto();
      if (picked) update({ evidence: picked });
    } catch {
      setPhotoFailed(true);
    }
  }

  async function submit() {
    if (inFlight.current || !consent) return;
    inFlight.current = true;
    setSending(true);
    setFailure(null);
    try {
      const saved = await api.submit(toInput(draft!, language));
      // Success is shown only for a ticket the server has stored and returned.
      // It sits on top of the tabs, so going back leads home, not into the form.
      if (router.canDismiss()) router.dismissAll();
      router.push({ pathname: '/success/[ticketId]', params: { ticketId: saved.ticketId } });
    } catch (error) {
      setFailure(error);
      inFlight.current = false;
      setSending(false);
    }
  }

  const edit = (href: '/transcript' | '/details' | '/location') => ({
    label: t('edit'),
    onPress: () => router.dismissTo(href),
  });

  return (
    <Screen
      back
      language
      step={4}
      title={t('reviewTitle')}
      footer={
        <>
          <Checkbox
            testID="consent-checkbox"
            label={t('consent')}
            checked={consent}
            onChange={setConsent}
          />
          <Button
            testID="submit"
            label={t(sending ? 'submitting' : failure ? 'retry' : COPY.submit)}
            disabled={!consent}
            busy={sending}
            onPress={submit}
          />
        </>
      }>
      {failure ? (
        <>
          <Notice testID="submit-error" tone="error">
            {ticketId
              ? errorMessage(failure, t)
              : `${t(rejected ? 'submitFailed' : 'submitUnconfirmed')} ${errorMessage(failure, t)}`}
          </Notice>
          {ticketId ? (
            <Button
              variant="secondary"
              label={t('viewComplaint')}
              onPress={() =>
                router.push({ pathname: '/complaints/[ticketId]', params: { ticketId } })
              }
            />
          ) : null}
        </>
      ) : null}
      <Notice>{t('demoShort')}</Notice>

      <Section title={t('confirmedText')} action={edit('/transcript')}>
        <Detail label={t('inputMethod')} value={t(INPUT_LABELS[draft.inputMethod])} />
        {draft.originalTranscript ? (
          <Detail label={t('originalComplaint')} value={draft.originalTranscript} />
        ) : null}
        <Detail label={t('confirmedText')} value={draft.transcript} />
        {draft.audioUrl ? <AudioPlayer uri={draft.audioUrl} label={t('yourRecording')} /> : null}
      </Section>

      <Section title={t('detailsTitle')} action={edit('/details')}>
        <Detail label={t('category')} value={t(draft.category)} />
        <SeverityText severity={draft.severity} />
        <Detail label={t('description')} value={draft.description} />
      </Section>

      <Section title={t('location')} action={edit('/location')}>
        {location.addressText ? (
          <Detail label={t('address')} value={location.addressText} />
        ) : null}
        {location.landmark ? <Detail label={t('landmark')} value={location.landmark} /> : null}
        {location.coordinates ? (
          <Detail
            label={t('accuracy', { m: Math.round(location.coordinates.accuracyMeters) })}
            value={formatCoordinates(location)}
          />
        ) : null}
      </Section>

      {/* Offered only where photos can actually be attached. */}
      {canPickPhoto ? (
        <Section title={t('photo')}>
          {evidence ? (
            <>
              <Image
                testID="photo-preview"
                accessibilityLabel={t('photo')}
                source={{ uri: `data:${evidence.mimeType};base64,${evidence.base64}` }}
                style={styles.image}
                resizeMode="cover"
              />
              <Button
                variant="text"
                label={t('removePhoto')}
                onPress={() => update({ evidence: null })}
              />
            </>
          ) : (
            <Button testID="add-photo" variant="secondary" label={t('addPhoto')} onPress={addPhoto} />
          )}
          {photoFailed ? <Notice tone="error">{t('photoError')}</Notice> : null}
        </Section>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  image: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: radius.control,
    marginBottom: space.xs,
  },
});

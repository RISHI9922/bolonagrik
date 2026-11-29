import { Redirect, router } from 'expo-router';
import { useRef, useState } from 'react';
import { Image, StyleSheet } from 'react-native';

import type { ComplaintInput, Language } from '@shared/complaint';

import { ApiError, api } from '@/api/client';
import { errorMessage } from '@/api/error-message';
import { AudioPlayer } from '@/components/AudioPlayer';
import { Button } from '@/components/Button';
import { INPUT_LABELS, formatCoordinates } from '@/components/Complaint';
import { Checkbox } from '@/components/Form';
import { PhotoEvidence } from '@/components/PhotoEvidence';
import { Screen } from '@/components/Screen';
import { Detail, DetailGrid, Note, Notice, Section } from '@/components/Surface';
import { Txt } from '@/components/Txt';
import { canAttach } from '@/platform/attachments';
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
  const [attaching, setAttaching] = useState(false);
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
    if (inFlight.current || !consent || attaching) return;
    inFlight.current = true;
    setSending(true);
    setFailure(null);
    try {
      const saved = await api.submit(toInput(draft!, language), draft!.photos);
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
            disabled={!consent || attaching}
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
      <Note>{t('demoShort')}</Note>

      <Section title={t('confirmedText')} action={edit('/transcript')}>
        <Txt selectable>{draft.transcript}</Txt>
        <Detail label={t('inputMethod')} value={t(INPUT_LABELS[draft.inputMethod])} />
        {/* The words as first captured are shown only where they were changed. */}
        {draft.originalTranscript && draft.originalTranscript !== draft.transcript ? (
          <Detail label={t('originalComplaint')} value={draft.originalTranscript} />
        ) : null}
        {draft.audioUrl ? <AudioPlayer uri={draft.audioUrl} label={t('yourRecording')} /> : null}
      </Section>

      <Section title={t('detailsTitle')} action={edit('/details')}>
        <DetailGrid
          items={[
            { label: t('category'), value: t(draft.category) },
            { label: t('severity'), value: t(draft.severity) },
          ]}
        />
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
      {canAttach ? <PhotoEvidence onBusyChange={setAttaching} /> : null}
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

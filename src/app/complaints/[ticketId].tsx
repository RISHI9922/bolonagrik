import { useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { Image, StyleSheet } from 'react-native';

import { nativeName } from '@shared/languages';

import { api } from '@/api/client';
import { errorMessage } from '@/api/error-message';
import { useLoad } from '@/api/use-load';
import {
  DEPARTMENT_LABELS,
  INPUT_LABELS,
  StatusBadge,
  formatCoordinates,
  formatTime,
} from '@/components/Complaint';
import { SavedPhoto } from '@/components/PhotoEvidence';
import { Screen } from '@/components/Screen';
import { Card, Detail, DetailGrid, Notice, Section, StateView } from '@/components/Surface';
import { Txt } from '@/components/Txt';
import { COPY } from '@/platform/features';
import { usePreferences } from '@/state/preferences';
import { radius } from '@/theme/tokens';

function Evidence({ ticketId }: { ticketId: string }) {
  const { t } = usePreferences();
  const photo = useLoad(useCallback(() => api.evidence(ticketId), [ticketId]));
  return (
    <Section title={t('photo')}>
      {photo.status === 'loading' ? <StateView busy message={t('loading')} /> : null}
      {photo.status === 'error' ? (
        <StateView
          tone="error"
          message={errorMessage(photo.error, t)}
          action={{ label: t('retry'), onPress: photo.retry }}
        />
      ) : null}
      {photo.status === 'ready' ? (
        <Image
          testID="saved-photo"
          accessibilityLabel={t('photo')}
          source={{ uri: photo.data }}
          style={styles.image}
          resizeMode="cover"
        />
      ) : null}
    </Section>
  );
}

export default function ComplaintScreen() {
  const { ticketId } = useLocalSearchParams<{ ticketId: string }>();
  const { language, t } = usePreferences();
  const result = useLoad(useCallback(() => api.get(ticketId), [ticketId]));

  if (result.status !== 'ready') {
    return (
      <Screen back language>
        {result.status === 'loading' ? (
          <StateView busy message={t('loading')} />
        ) : (
          <StateView
            tone="error"
            icon="warning"
            message={errorMessage(result.error, t)}
            action={{ label: t('retry'), onPress: result.retry }}
          />
        )}
      </Screen>
    );
  }

  const complaint = result.data;
  const { location } = complaint;

  return (
    <Screen back language title={t(complaint.category)}>
      <Card>
        <Txt testID="detail-ticket-id" variant="label" selectable accessibilityRole="text">
          {complaint.ticketId}
        </Txt>
        <StatusBadge status={complaint.status} />
      </Card>
      <Notice tone="warning">{t(COPY.successNote)}</Notice>
      <Section>
        <Detail label={t('submittedAt')} value={formatTime(complaint.createdAt, language)} />
        <DetailGrid
          items={[
            { label: t('severity'), value: t(complaint.severity) },
            { label: t('department'), value: t(DEPARTMENT_LABELS[complaint.category]) },
          ]}
        />
      </Section>
      <Section title={t('description')}>
        <Txt selectable>{complaint.description}</Txt>
        <Detail label={t('inputMethod')} value={t(INPUT_LABELS[complaint.inputMethod])} />
        {complaint.recognitionLocale ? (
          <Detail
            label={t('recognitionLanguage')}
            value={nativeName(complaint.recognitionLocale.slice(0, 2))}
          />
        ) : null}
        {/* Earlier wordings are shown only where they differ from what is above. */}
        {complaint.originalTranscript &&
        complaint.originalTranscript !== complaint.confirmedTranscript ? (
          <Detail label={t('originalComplaint')} value={complaint.originalTranscript} />
        ) : null}
        {complaint.confirmedTranscript !== complaint.description ? (
          <Detail label={t('confirmedText')} value={complaint.confirmedTranscript} />
        ) : null}
      </Section>
      <Section title={t('location')}>
        {location.addressText ? <Detail label={t('address')} value={location.addressText} /> : null}
        {location.landmark ? <Detail label={t('landmark')} value={location.landmark} /> : null}
        {location.coordinates ? (
          <Detail
            label={t('accuracy', { m: Math.round(location.coordinates.accuracyMeters) })}
            value={formatCoordinates(location)}
          />
        ) : null}
      </Section>
      {complaint.photos?.length ? (
        // Saved on this phone: shown straight from the app's private folder.
        <Section title={t('photoEvidence')}>
          {complaint.photos.map((photo, index) => (
            <SavedPhoto key={photo.id} photo={photo} number={index + 1} />
          ))}
        </Section>
      ) : complaint.hasEvidence ? (
        <Evidence ticketId={complaint.ticketId} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  image: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.control },
});

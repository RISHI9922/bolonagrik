import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';

import { api } from '@/api/client';
import { errorMessage } from '@/api/error-message';
import { useLoad } from '@/api/use-load';
import { Button } from '@/components/Button';
import { StatusBadge, formatTime, locationSummary } from '@/components/Complaint';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Card, Detail, Notice, Section, StateView } from '@/components/Surface';
import { Txt } from '@/components/Txt';
import { COPY } from '@/platform/features';
import { useDraft } from '@/state/draft';
import { usePreferences } from '@/state/preferences';
import { colors, size, space } from '@/theme/tokens';

export default function SuccessScreen() {
  const { ticketId } = useLocalSearchParams<{ ticketId: string }>();
  const { language, t } = usePreferences();
  const { clear } = useDraft();
  // Read the ticket back, so success is only shown for a stored complaint.
  const complaint = useLoad(useCallback(() => api.get(ticketId), [ticketId]));
  const saved = complaint.status === 'ready';

  useEffect(() => {
    if (!saved) return;
    clear();
    AccessibilityInfo.announceForAccessibility(`${t(COPY.successTitle)}. ${ticketId}`);
    // Announced once, when the saved ticket first appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved, clear]);

  return (
    <Screen
      language
      footer={
        <>
          {saved ? (
            <Button
              testID="view-complaint"
              label={t('viewComplaint')}
              onPress={() =>
                router.push({ pathname: '/complaints/[ticketId]', params: { ticketId } })
              }
            />
          ) : null}
          <Button
            testID="report-another"
            variant="secondary"
            label={t('reportAnother')}
            onPress={() => router.dismissTo('/')}
          />
        </>
      }>
      {complaint.status === 'loading' ? <StateView busy message={t('loading')} /> : null}
      {complaint.status === 'error' ? (
        <StateView
          tone="error"
          icon="offline"
          message={`${t('loadFailed')} ${errorMessage(complaint.error, t)}`}
          action={{ label: t('retry'), onPress: complaint.retry }}
        />
      ) : null}
      {complaint.status === 'ready' ? (
        <>
          <View style={styles.heading}>
            <Icon name="checkCircle" size={size.iconLarge} />
            <Txt variant="title" center>
              {t(COPY.successTitle)}
            </Txt>
          </View>
          <Card>
            <View>
              <Txt variant="caption" color={colors.textMuted}>
                {t(COPY.reference)}
              </Txt>
              <Txt testID="ticket-id" variant="heading" selectable accessibilityRole="text">
                {complaint.data.ticketId}
              </Txt>
            </View>
            <StatusBadge status={complaint.data.status} />
          </Card>
          <Notice tone="warning">{t(COPY.successNote)}</Notice>
          <Section>
            <Detail label={t('category')} value={t(complaint.data.category)} />
            <Detail label={t('description')} value={complaint.data.description} />
            <Detail label={t('location')} value={locationSummary(complaint.data.location, t)} />
            <Detail
              label={t('submittedAt')}
              value={formatTime(complaint.data.createdAt, language)}
            />
          </Section>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ heading: { gap: space.sm, alignItems: 'center' } });

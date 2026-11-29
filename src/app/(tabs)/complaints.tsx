import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import type { Complaint, ComplaintPage } from '@shared/complaint';

import { api } from '@/api/client';
import { errorMessage } from '@/api/error-message';
import { Button } from '@/components/Button';
import { StatusBadge, formatTime, locationSummary } from '@/components/Complaint';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { StateView } from '@/components/Surface';
import { Txt } from '@/components/Txt';
import { COPY } from '@/platform/features';
import { usePreferences } from '@/state/preferences';
import { colors, radius, size, space } from '@/theme/tokens';

function ComplaintRow({ complaint }: { complaint: Complaint }) {
  const { language, t } = usePreferences();
  return (
    <Pressable
      testID={`complaint-${complaint.ticketId}`}
      accessibilityRole="link"
      android_ripple={{ color: colors.ripple }}
      onPress={() =>
        router.push({
          pathname: '/complaints/[ticketId]',
          params: { ticketId: complaint.ticketId },
        })
      }
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.tile}>
        <Icon name={complaint.category} size={size.iconSmall} color={colors.ink} />
      </View>
      <View style={styles.body}>
        <Txt weight="semibold">{t(complaint.category)}</Txt>
        <Txt variant="small" numberOfLines={2}>
          {locationSummary(complaint.location, t)}
        </Txt>
        <Txt variant="caption" color={colors.textMuted}>
          {complaint.ticketId}
        </Txt>
        <Txt variant="caption" color={colors.textMuted}>
          {formatTime(complaint.createdAt, language)}
          {complaint.inputMethod === 'sample' ? ` · ${t('inputSample')}` : ''}
        </Txt>
        <StatusBadge status={complaint.status} />
      </View>
      <Icon name="next" size={size.iconSmall} color={colors.textMuted} />
    </Pressable>
  );
}

export default function ComplaintsScreen() {
  const { t } = usePreferences();
  const [page, setPage] = useState<ComplaintPage | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(true);

  const load = useCallback(async (previous: ComplaintPage | null) => {
    try {
      const next = await api.list(previous?.nextCursor ?? undefined);
      setPage({ ...next, items: [...(previous?.items ?? []), ...next.items] });
      setError(null);
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }, []);

  // Refresh whenever the list comes back into view.
  useFocusEffect(
    useCallback(() => {
      void load(null);
    }, [load]),
  );

  function loadWith(previous: ComplaintPage | null) {
    setBusy(true);
    void load(previous);
  }

  const empty = page?.items.length === 0;

  return (
    <Screen
      tab
      title={t('myComplaints')}
      refreshControl={
        <RefreshControl refreshing={busy && page !== null} onRefresh={() => loadWith(null)} />
      }>
      <Txt variant="small" color={colors.textMuted}>
        {t(COPY.savedNote)}
      </Txt>
      {error ? (
        <StateView
          tone="error"
          icon="offline"
          message={`${t('loadFailed')} ${errorMessage(error, t)}`}
          action={{ label: t('retry'), onPress: () => loadWith(page) }}
        />
      ) : null}
      {empty && !error ? (
        <StateView
          testID="empty-list"
          icon="list"
          message={`${t('emptyList')} ${t('emptyHint')}`}
          action={{ label: t('reportByVoice'), onPress: () => router.navigate('/') }}
        />
      ) : null}
      {page?.items.length ? (
        <View>
          {page.items.map((complaint) => (
            <ComplaintRow key={complaint.ticketId} complaint={complaint} />
          ))}
        </View>
      ) : null}
      {busy && !page ? <StateView busy message={t('loading')} /> : null}
      {page?.nextCursor && !busy ? (
        <Button
          testID="load-more"
          variant="secondary"
          label={t('loadMore')}
          onPress={() => loadWith(page)}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.md,
    paddingVertical: space.md,
    borderBottomWidth: size.hairline,
    borderBottomColor: colors.divider,
  },
  tile: {
    width: size.pill,
    height: size.pill,
    borderRadius: radius.small,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, gap: space.xs },
  pressed: { backgroundColor: colors.surface },
});

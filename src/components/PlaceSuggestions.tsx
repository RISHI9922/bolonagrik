/**
 * "Did you mean …?" for a place the recogniser may have misheard. Names come only from places this
 * person confirmed in earlier reports. Nothing changes until they tap, they can undo, and the
 * original transcript is never touched.
 */
import { applySuggestion, confirmedPlaces, suggestPlaces } from '@shared/places';
import type { PlaceSuggestion } from '@shared/places';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { api } from '@/api/client';
import { useLoad } from '@/api/use-load';
import { usePreferences } from '@/state/preferences';
import { colors, space } from '@/theme/tokens';

import { Button, ButtonRow } from './Button';
import { Card } from './Surface';
import { Txt } from './Txt';

export function PlaceSuggestions({
  transcript,
  onChange,
}: {
  transcript: string;
  onChange: (transcript: string) => void;
}) {
  const { t } = usePreferences();
  // Without the history there is simply nothing to suggest.
  const history = useLoad(useCallback(() => api.list(), []));
  const places = useMemo(
    () => (history.status === 'ready' ? confirmedPlaces(history.data.items) : []),
    [history],
  );
  const [kept, setKept] = useState<string[]>([]);
  const [applied, setApplied] = useState<{ before: string; after: string; item: PlaceSuggestion } | null>(null);
  const next = useMemo(
    () => suggestPlaces(transcript, places, { limit: 3 }).find((item) => !kept.includes(item.name)),
    [transcript, places, kept],
  );

  if (applied && applied.after === transcript) {
    return (
      <Card testID="place-applied">
        <Txt variant="small" accessibilityLiveRegion="polite">
          {t('placeApplied', { heard: applied.item.heard, name: applied.item.replacement })}
        </Txt>
        <Button
          testID="place-undo"
          variant="text"
          label={t('placeUndo')}
          onPress={() => {
            setKept((names) => [...names, applied.item.name]);
            setApplied(null);
            onChange(applied.before);
          }}
        />
      </Card>
    );
  }
  if (!next) return null;
  return (
    <Card testID="place-suggestion">
      <View style={styles.words}>
        <Txt variant="small" color={colors.textMuted}>
          {t('placeHeard', { heard: next.heard })}
        </Txt>
        <Txt variant="heading">{t('placeQuestion', { name: next.name })}</Txt>
      </View>
      <ButtonRow>
        <Button
          testID="place-keep"
          grow
          variant="secondary"
          label={t('placeKeep')}
          onPress={() => setKept((names) => [...names, next.name])}
        />
        <Button
          testID="place-use"
          grow
          label={t('placeUse')}
          accessibilityHint={t('placeApplied', { heard: next.heard, name: next.replacement })}
          onPress={() => {
            const after = applySuggestion(transcript, next);
            setApplied({ before: transcript, after, item: next });
            onChange(after);
          }}
        />
      </ButtonRow>
    </Card>
  );
}

const styles = StyleSheet.create({ words: { gap: space.xs } });

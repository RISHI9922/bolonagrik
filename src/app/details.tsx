import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CATEGORIES, LIMITS, SEVERITIES } from '@shared/complaint';

import { Button } from '@/components/Button';
import { DEPARTMENT_LABELS } from '@/components/Complaint';
import { Field, OptionList, Segmented } from '@/components/Form';
import { Screen } from '@/components/Screen';
import { Detail, Note } from '@/components/Surface';
import { Txt } from '@/components/Txt';
import { useDraft } from '@/state/draft';
import { usePreferences } from '@/state/preferences';
import { colors, space } from '@/theme/tokens';

export default function DetailsScreen() {
  const { t } = usePreferences();
  const { draft, update } = useDraft();
  const [attempted, setAttempted] = useState(false);

  if (!draft?.transcriptConfirmed || !draft.suggestion) return <Redirect href="/" />;

  const { suggestion } = draft;
  const tooShort = draft.description.trim().length < LIMITS.transcriptMin;
  const because = (words: string[]) =>
    words.length ? t('suggestedBecause', { words: words.slice(0, 4).join(', ') }) : t('noMatch');
  const categoryReason = suggestion.ambiguous
    ? t('mixedMatch', { words: suggestion.categoryMatches.slice(0, 4).join(', ') })
    : because(suggestion.categoryMatches);

  function proceed() {
    setAttempted(true);
    if (tooShort) return;
    update({ detailsConfirmed: true });
    router.push('/location');
  }

  return (
    <Screen
      back
      language
      step={2}
      title={t('detailsTitle')}
      footer={<Button testID="confirm-details" label={t('continue')} onPress={proceed} />}>
      <Note>{t('suggestionNote')}</Note>

      <OptionList
        label={t('category')}
        options={CATEGORIES.map((value) => ({ value, label: t(value), icon: value }))}
        value={draft.category}
        onChange={(category) => update({ category })}
      />
      <View style={styles.about}>
        <Txt testID="category-reason" variant="small" color={colors.textMuted}>
          {categoryReason}
        </Txt>
        <Detail label={t('department')} value={t(DEPARTMENT_LABELS[draft.category])} />
      </View>

      <View style={styles.about}>
        <Segmented
          label={t('severity')}
          options={SEVERITIES.map((value) => ({ value, label: t(value) }))}
          value={draft.severity}
          onChange={(severity) => update({ severity })}
        />
        {suggestion.severityMatches.length ? (
          <Txt variant="small" color={colors.textMuted}>
            {because(suggestion.severityMatches)}
          </Txt>
        ) : null}
      </View>

      <Field
        testID="landmark-input"
        label={t('landmark')}
        placeholder={t('landmarkPlaceholder')}
        maxLength={LIMITS.landmarkMax}
        value={draft.location.landmark}
        onChangeText={(landmark) =>
          update({ location: { ...draft.location, landmark }, locationConfirmed: false })
        }
      />
      <Field
        testID="description-input"
        label={t('description')}
        error={attempted && tooShort ? t('tooShort') : undefined}
        multiline
        maxLength={LIMITS.transcriptMax}
        value={draft.description}
        onChangeText={(description) => update({ description })}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({ about: { gap: space.sm } });

import { router } from 'expo-router';

import { Screen } from '@/components/Screen';
import { StateView } from '@/components/Surface';
import { usePreferences } from '@/state/preferences';

export default function NotFoundScreen() {
  const { t } = usePreferences();
  return (
    <Screen>
      <StateView
        icon="warning"
        message={t('notFound')}
        action={{ label: t('home'), onPress: () => router.replace('/') }}
      />
    </Screen>
  );
}

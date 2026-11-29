import { Tabs } from 'expo-router';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import type { IconName } from '@/components/Icon';
import { Txt } from '@/components/Txt';
import { usePreferences } from '@/state/preferences';
import { colors, layout, lineHeightFor, radius, size, space } from '@/theme/tokens';

const LABEL_SCALE = 1.3;

export default function TabLayout() {
  const { t } = usePreferences();
  // Room for a 48 point target plus the gesture or button navigation area.
  const { bottom } = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  // Navigation labels grow with the system text size, up to a point, and the bar with them.
  const labelScale = Math.min(fontScale, LABEL_SCALE);
  // A little spare, for scripts laid out with their font's own spacing.
  const labelLine = Math.ceil(lineHeightFor('caption', t('tabReport')) * labelScale) + space.xs;

  const tab = (icon: IconName, label: string, testID: string) => ({
    title: 'BoloNagrik',
    tabBarAccessibilityLabel: label,
    tabBarButtonTestID: testID,
    tabBarIcon: ({ color, focused }: { color: unknown; focused: boolean }) => (
      // A short bar marks the open tab, so it does not rely on shade alone.
      <View style={styles.icon}>
        <View style={[styles.marker, focused && styles.markerOn]} />
        <Icon name={icon} size={size.iconSmall + space.xs / 2} color={String(color)} />
      </View>
    ),
    tabBarLabel: ({ color }: { color: unknown }) => (
      <Txt
        variant="caption"
        weight="semibold"
        color={String(color)}
        numberOfLines={1}
        maxFontSizeMultiplier={LABEL_SCALE}>
        {label}
      </Txt>
    ),
  });

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          height: size.tabBar + labelLine + bottom,
          paddingBottom: bottom,
          paddingTop: space.xs,
          backgroundColor: colors.background,
          borderTopColor: colors.divider,
          // On wide windows the tabs stay under the content column.
          width: '100%',
          maxWidth: layout.maxWidth,
          alignSelf: 'center',
        },
        sceneStyle: { backgroundColor: colors.background },
      }}>
      <Tabs.Screen name="index" options={tab('mic', t('tabReport'), 'home-tab')} />
      <Tabs.Screen
        name="complaints"
        options={tab('list', t('tabComplaints'), 'my-complaints')}
      />
      <Tabs.Screen name="settings" options={tab('settings', t('tabSettings'), 'settings-tab')} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  icon: { alignItems: 'center', gap: space.xs / 2 },
  marker: { width: space.xl, height: size.progress, borderRadius: radius.full },
  markerOn: { backgroundColor: colors.ink },
});

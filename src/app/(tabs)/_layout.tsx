import { Tabs } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import type { IconName } from '@/components/Icon';
import { Txt } from '@/components/Txt';
import { usePreferences } from '@/state/preferences';
import { colors, layout, radius, size, space } from '@/theme/tokens';

export default function TabLayout() {
  const { t } = usePreferences();
  // Room for a 48 point target plus the gesture or button navigation area.
  const { bottom } = useSafeAreaInsets();

  const tab = (icon: IconName, label: string, testID: string) => ({
    title: 'BoloNagrik',
    tabBarAccessibilityLabel: label,
    tabBarButtonTestID: testID,
    tabBarIcon: ({ color, focused }: { color: unknown; focused: boolean }) => (
      // A short bar marks the open tab, so it does not rely on shade alone.
      <View style={styles.icon}>
        <View style={[styles.marker, focused && styles.markerOn]} />
        <Icon name={icon} color={String(color)} />
      </View>
    ),
    tabBarLabel: ({ color }: { color: unknown }) => (
      // Navigation labels grow with the system text size, up to a point.
      <Txt variant="caption" color={String(color)} numberOfLines={1} maxFontSizeMultiplier={1.3}>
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
        tabBarInactiveTintColor: colors.controlBorder,
        tabBarStyle: {
          height: size.tabBar + bottom,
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
      <Tabs.Screen name="complaints" options={tab('list', t('myComplaints'), 'my-complaints')} />
      <Tabs.Screen name="settings" options={tab('settings', t('tabSettings'), 'settings-tab')} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  icon: { alignItems: 'center', gap: space.xs },
  marker: { width: space.xl, height: space.xs, borderRadius: radius.full },
  markerOn: { backgroundColor: colors.ink },
});

import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Manrope_700Bold } from '@expo-google-fonts/manrope/700Bold';
import { NotoSansBengali_400Regular } from '@expo-google-fonts/noto-sans-bengali/400Regular';
import { NotoSansBengali_600SemiBold } from '@expo-google-fonts/noto-sans-bengali/600SemiBold';
import { NotoSansDevanagari_400Regular } from '@expo-google-fonts/noto-sans-devanagari/400Regular';
import { NotoSansDevanagari_600SemiBold } from '@expo-google-fonts/noto-sans-devanagari/600SemiBold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { applyFocusRing } from '@/platform/focus-ring';
import { DraftProvider } from '@/state/draft';
import { PreferencesProvider } from '@/state/preferences';
import { colors } from '@/theme/tokens';

export { ErrorBoundary } from 'expo-router';

applyFocusRing(colors.ink, colors.divider);

/** Keeps the tabs underneath when a screen is opened directly by its address. */
export const unstable_settings = { anchor: '(tabs)' };

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Inter_400Regular,
    Inter_600SemiBold,
    Manrope_700Bold,
    NotoSansBengali_400Regular,
    NotoSansBengali_600SemiBold,
    NotoSansDevanagari_400Regular,
    NotoSansDevanagari_600SemiBold,
  });

  // A font that fails to load must not block reporting; system fonts take over.
  if (!loaded && !error) return null;

  return (
    <PreferencesProvider>
      <DraftProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            title: 'BoloNagrik',
            contentStyle: { backgroundColor: colors.background },
          }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="language" options={{ presentation: 'modal' }} />
        </Stack>
      </DraftProvider>
    </PreferencesProvider>
  );
}

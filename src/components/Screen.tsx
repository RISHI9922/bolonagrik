/**
 * The frame of every screen: safe areas, app bar, aligned title, scrolling
 * content, keyboard avoidance and a bottom action area. One horizontal gutter is
 * shared by all of them.
 */
import { router } from 'expo-router';
import type { ReactElement, ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import type { RefreshControlProps } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useIsOffline } from '@/platform/connectivity';
import { usePreferences } from '@/state/preferences';
import { colors, layout, radius, size, space } from '@/theme/tokens';

import { Icon } from './Icon';
import { LanguageButton } from './LanguagePicker';
import { Notice } from './Surface';
import { Txt } from './Txt';

export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

interface ScreenProps {
  children: ReactNode;
  title?: string;
  /** Position in the four-step report. */
  step?: number;
  /** Shows a back button. Tab screens have none. */
  back?: boolean;
  /** The language switch in the app bar; "disabled" while the microphone is open. */
  language?: boolean | 'disabled';
  /** Fixed content below the app bar that never scrolls away. */
  header?: ReactNode;
  /** Actions at the bottom. They scroll with the page when space is short. */
  footer?: ReactNode;
  /** Set on tab screens, where the tab bar already covers the bottom inset. */
  tab?: boolean;
  refreshControl?: ReactElement<RefreshControlProps>;
}

export function Screen({
  children,
  title,
  step,
  back,
  language,
  header,
  footer,
  tab,
  refreshControl,
}: ScreenProps) {
  const { t } = usePreferences();
  const offline = useIsOffline();
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const gutter = { paddingHorizontal: layout.gutter(width) };
  // A fixed footer would crowd out the content on short screens or with large text.
  const pinned = height >= layout.compactHeight && fontScale < 1.5;
  const bottom = tab ? space.none : insets.bottom;

  const actions = footer ? <View style={styles.actions}>{footer}</View> : null;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      {/* Android draws edge to edge, so the window does not resize for the keyboard. */}
      <KeyboardAvoidingView style={styles.fill} behavior="padding">
        {back || language ? (
          <View style={[styles.column, styles.appBar, gutter]}>
            {back ? (
              <Pressable
                testID="back"
                accessibilityRole="button"
                accessibilityLabel={t('back')}
                android_ripple={{ color: colors.ripple, borderless: true }}
                onPress={goBack}
                style={styles.back}>
                <Icon name="back" />
              </Pressable>
            ) : null}
            <View style={styles.fill} />
            {language ? <LanguageButton disabled={language === 'disabled'} /> : null}
          </View>
        ) : null}
        {step ? (
          <View style={[styles.column, gutter]} aria-hidden importantForAccessibility="no">
            <View style={styles.progress}>
              {[1, 2, 3, 4].map((n) => (
                <View key={n} style={[styles.segment, n <= step && styles.segmentDone]} />
              ))}
            </View>
          </View>
        ) : null}
        {header ? <View style={[styles.column, gutter]}>{header}</View> : null}
        <ScrollView
          style={styles.fill}
          keyboardShouldPersistTaps="handled"
          refreshControl={refreshControl}
          contentContainerStyle={[
            styles.column,
            styles.content,
            gutter,
            { paddingBottom: space.xl + (footer && pinned ? space.none : bottom) },
          ]}>
          {offline ? (
            <View accessibilityLiveRegion="polite" role="status">
              <Notice testID="offline-banner" tone="warning">
                {t('offline')}
              </Notice>
            </View>
          ) : null}
          {title ? (
            <View>
              {step ? (
                <Txt variant="caption" color={colors.textMuted}>
                  {t('step', { n: step })}
                </Txt>
              ) : null}
              <Txt variant="title">{title}</Txt>
            </View>
          ) : null}
          {children}
          {pinned ? null : actions}
        </ScrollView>
        {actions && pinned ? (
          <View style={[styles.footer, { paddingBottom: space.md + bottom }]}>
            <View style={[styles.column, gutter]}>{actions}</View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  fill: { flex: 1 },
  column: { width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' },
  appBar: { minHeight: size.appBar, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  // Pulled out so that the arrow itself lines up with the gutter.
  back: {
    width: size.touch,
    height: size.touch,
    marginLeft: -(size.touch - size.icon) / 2,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progress: { flexDirection: 'row', gap: space.xs },
  segment: { flex: 1, height: space.xs, borderRadius: radius.full, backgroundColor: colors.divider },
  segmentDone: { backgroundColor: colors.ink },
  content: { flexGrow: 1, gap: space.lg, paddingTop: space.lg },
  footer: {
    paddingTop: space.md,
    borderTopWidth: size.hairline,
    borderTopColor: colors.divider,
    backgroundColor: colors.background,
  },
  actions: { gap: space.sm },
});

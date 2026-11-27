/**
 * The "Ink" orb: three uneven black shapes that turn against each other and swell
 * with the measured microphone level. Plain Views moved by transform and opacity,
 * so it needs no drawing library. With no measured level it never pretends to
 * react, and with reduced motion nothing moves.
 */
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, size, space } from '@/theme/tokens';

import { Icon } from './Icon';

export type OrbState = 'idle' | 'listening' | 'processing';

/** The browser has no native animation driver. */
const NATIVE = Platform.OS !== 'web';
const STEPS = [0, 1, 2, 3, 4, 5, 6];

/** Share of the orb, turn time, direction, strength of the swell and shade. */
const LAYERS = [
  { share: 0.84, turn: 19_000, reverse: false, swell: 0.18, lag: 260, opacity: 0.08, corners: [0.5, 0.4, 0.46, 0.36] },
  { share: 0.75, turn: 13_000, reverse: true, swell: 0.14, lag: 190, opacity: 0.17, corners: [0.38, 0.5, 0.4, 0.48] },
  { share: 0.66, turn: 23_000, reverse: false, swell: 0.07, lag: 120, opacity: 1, corners: [0.52, 0.45, 0.5, 0.43] },
];

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => mounted && setReduced(value));
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);
  return reduced;
}

/** Animations run only while their screen is the one being looked at. */
function useScreenFocused(): boolean {
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  return focused;
}

export function Orb({
  label,
  onPress,
  state = 'idle',
  level,
  disabled = false,
  diameter,
  testID,
}: {
  label: string;
  onPress: () => void;
  state?: OrbState;
  /** Latest measured input level, 0 to 1. Leave out when nothing is measured. */
  level?: number;
  disabled?: boolean;
  diameter: number;
  testID?: string;
}) {
  const reduced = useReducedMotion();
  const focused = useScreenFocused();
  const [turns] = useState(() => LAYERS.map(() => new Animated.Value(0)));
  const [swells] = useState(() => LAYERS.map(() => new Animated.Value(0)));
  const [breath] = useState(() => new Animated.Value(0));
  const processing = state === 'processing';
  const moving = focused && !reduced;

  useEffect(() => {
    if (!moving) return;
    let stopped = false;
    const running: Animated.CompositeAnimation[] = [];
    LAYERS.forEach((layer, index) => {
      const turn = turns[index]!;
      const duration = processing ? 2400 + index * 300 : layer.turn;
      const round = (span: number) =>
        Animated.timing(turn, { toValue: 1, duration: span, easing: Easing.linear, useNativeDriver: NATIVE });
      // Carry on from the present angle, so a change of state never makes a shape jump.
      turn.stopAnimation((value) => {
        if (stopped) return;
        const from = value % 1;
        turn.setValue(from);
        const finish = round(duration * (1 - from));
        running.push(finish);
        finish.start(({ finished }) => {
          if (!finished || stopped) return;
          turn.setValue(0);
          const loop = Animated.loop(round(duration));
          running.push(loop);
          loop.start();
        });
      });
    });
    return () => {
      stopped = true;
      running.forEach((animation) => animation.stop());
    };
  }, [moving, processing, turns]);

  const breathing = moving && state === 'idle';
  useEffect(() => {
    const ease = (toValue: number, duration: number) =>
      Animated.timing(breath, { toValue, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE });
    if (!breathing) {
      const settle = ease(0, 250);
      settle.start();
      return () => settle.stop();
    }
    const loop = Animated.loop(Animated.sequence([ease(1, 2250), ease(0, 2250)]));
    loop.start();
    return () => loop.stop();
  }, [breathing, breath]);

  const heard = state === 'listening' ? (level ?? 0) : 0;
  useEffect(() => {
    if (!moving) {
      swells.forEach((swell) => swell.setValue(0));
      return;
    }
    // Outer layers settle more slowly, which gives the movement its softness.
    const move = Animated.parallel(
      LAYERS.map((layer, index) =>
        Animated.timing(swells[index]!, {
          toValue: heard,
          duration: layer.lag,
          easing: Easing.out(Easing.quad),
          useNativeDriver: NATIVE,
        }),
      ),
    );
    move.start();
    return () => move.stop();
  }, [heard, moving, swells]);

  const centre = Math.round(diameter * LAYERS[2]!.share);
  const showSteps = reduced && state === 'listening' && level !== undefined;

  return (
    <View style={styles.wrap}>
      <View style={[styles.stage, { width: diameter, height: diameter }]}>
        <Animated.View
          aria-hidden
          importantForAccessibility="no-hide-descendants"
          style={[
            styles.fill,
            { transform: [{ scale: breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] }) }] },
          ]}>
          {LAYERS.map((layer, index) => {
            const side = Math.round(diameter * layer.share);
            const [a, b, c, d] = layer.corners.map((corner) => side * corner);
            return (
              <Animated.View
                key={index}
                testID={index === 0 ? 'orb-swell' : undefined}
                style={[
                  styles.layer,
                  {
                    width: side,
                    height: side,
                    left: (diameter - side) / 2,
                    top: (diameter - side) / 2,
                    opacity: processing || disabled ? layer.opacity * 0.6 : layer.opacity,
                    borderTopLeftRadius: a,
                    borderTopRightRadius: b,
                    borderBottomRightRadius: c,
                    borderBottomLeftRadius: d,
                    transform: [
                      {
                        rotate: turns[index]!.interpolate({
                          inputRange: [0, 1],
                          outputRange: ['0deg', layer.reverse ? '-360deg' : '360deg'],
                        }),
                      },
                      {
                        scale: swells[index]!.interpolate({
                          inputRange: [0, 1],
                          outputRange: [1, 1 + layer.swell],
                        }),
                      },
                    ],
                  },
                ]}
              />
            );
          })}
        </Animated.View>
        {/* The button itself never moves, so it is always easy to hit. */}
        <View
          style={[
            styles.clip,
            { width: centre, height: centre, left: (diameter - centre) / 2, top: (diameter - centre) / 2 },
          ]}>
          <Pressable
            testID={testID}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ disabled }}
            disabled={disabled}
            android_ripple={{ color: colors.rippleOnInk }}
            onPress={onPress}
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
            <Icon name={state === 'listening' ? 'stop' : 'mic'} size={centre * 0.4} color={colors.onInk} />
          </Pressable>
        </View>
      </View>
      {showSteps ? (
        <View testID="level-steps" aria-hidden style={styles.steps}>
          {STEPS.map((step) => (
            <View key={step} style={[styles.step, heard * 7 > step + 0.3 ? null : styles.stepOff]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: space.sm },
  stage: { alignSelf: 'center' },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  layer: { position: 'absolute', backgroundColor: colors.ink },
  clip: { position: 'absolute', borderRadius: radius.full, overflow: 'hidden' },
  button: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: radius.full, minWidth: size.touch },
  pressed: { opacity: 0.7 },
  steps: { flexDirection: 'row', gap: space.xs },
  step: { width: space.lg, height: space.sm, borderRadius: radius.control, backgroundColor: colors.ink },
  stepOff: { opacity: 0.14 },
});

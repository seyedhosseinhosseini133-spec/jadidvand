import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { useThemeFx } from '@/lib/themeFx';

/**
 * Full-screen, non-interactive transition layer for day/night switching.
 * A red ripple blooms from the tapped point, a light sweep crosses the
 * screen, and everything fades out to reveal the new palette.
 */
export function ThemeWipe() {
  const { token, origin, toDark } = useThemeFx();
  const { width, height } = useWindowDimensions();

  const scale = useSharedValue(0);
  const opacity = useSharedValue(0);
  const sweep = useSharedValue(0);
  const flash = useSharedValue(0);

  const diameter = Math.hypot(width, height) * 1.2;
  const cx = origin?.x ?? width / 2;
  const cy = origin?.y ?? height / 2;

  useEffect(() => {
    if (token === 0) return;

    scale.value = 0;
    opacity.value = 0;
    sweep.value = 0;
    flash.value = 0;

    opacity.value = withSequence(
      withTiming(1, { duration: 130 }),
      withDelay(430, withTiming(0, { duration: 380, easing: Easing.in(Easing.quad) })),
    );
    scale.value = withTiming(1, { duration: 820, easing: Easing.out(Easing.cubic) });

    sweep.value = withSequence(
      withDelay(90, withTiming(1, { duration: 620, easing: Easing.inOut(Easing.cubic) })),
      withTiming(1, { duration: 1 }),
    );

    flash.value = withSequence(
      withDelay(160, withTiming(toDark ? 0.5 : 0.34, { duration: 260 })),
      withDelay(240, withTiming(0, { duration: 340, easing: Easing.inOut(Easing.quad) })),
    );
  }, [flash, opacity, scale, sweep, token, toDark]);

  const bloomStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  const ringStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scale.value, [0, 0.55, 1], [0, 0.9, 0.15]),
    transform: [{ scale: interpolate(scale.value, [0, 1], [0.86, 1.02]) }],
  }));

  const sweepStyle = useAnimatedStyle(() => ({
    opacity: interpolate(sweep.value, [0, 0.2, 0.5, 0.9, 1], [0, 0.0, 0.5, 0.12, 0]),
    transform: [
      { translateX: interpolate(sweep.value, [0, 1], [-width * 0.7, width * 1.1]) },
      { rotate: '18deg' },
    ],
  }));

  const flashStyle = useAnimatedStyle(() => ({
    opacity: flash.value,
    backgroundColor: toDark ? '#080a0d' : '#ffffff',
  }));

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* incoming-palette wash */}
      <Animated.View style={[StyleSheet.absoluteFill, flashStyle]} />

      {/* red ripple expanding from the toggle */}
      <Animated.View
        style={[
          styles.bloom,
          {
            width: diameter,
            height: diameter,
            left: cx - diameter / 2,
            top: cy - diameter / 2,
            borderRadius: diameter / 2,
          },
          bloomStyle,
        ]}
      >
        <LinearGradient
          colors={['rgba(255,70,84,0.55)', 'rgba(215,25,32,0.22)', 'rgba(215,25,32,0)']}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      {/* leading edge of the ripple */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.ring,
          {
            width: diameter,
            height: diameter,
            left: cx - diameter / 2,
            top: cy - diameter / 2,
            borderRadius: diameter / 2,
          },
          ringStyle,
        ]}
      />

      {/* diagonal light sweep */}
      <Animated.View style={[styles.sweep, { width: width * 0.55, left: -width * 0.55 }, sweepStyle]}>
        <LinearGradient
          colors={[
            'rgba(255,255,255,0)',
            toDark ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.9)',
            'rgba(255,255,255,0)',
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  bloom: {
    position: 'absolute',
    overflow: 'hidden',
  },
  ring: {
    position: 'absolute',
    borderWidth: 2.5,
    borderColor: 'rgba(255, 86, 97, 0.9)',
    shadowColor: '#ef3340',
    shadowOpacity: 0.8,
    shadowRadius: 18,
    elevation: 12,
  },
  sweep: {
    position: 'absolute',
    top: -80,
    bottom: -80,
  },
});

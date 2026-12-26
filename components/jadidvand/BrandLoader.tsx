import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeOut,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

const ICON = require('../../public/icons/icon-512.png');
const LOGO = require('../../assets/logo-ribbon.png');

// Palette taken from jadidvand.ir CSS variables
const C = {
  bg: '#080a0d',
  bgSoft: '#0d1014',
  card: '#11151a',
  red: '#ef3340',
  redBright: '#ff4654',
  redDark: '#a90f15',
  white: '#ffffff',
  textSoft: '#d4d6d9',
  muted: '#8b9199',
  border: 'rgba(255, 255, 255, 0.07)',
  glass: 'rgba(18, 18, 24, 0.82)',
};

const SIZE = 172;

export function BrandLoader() {
  const reveal = useSharedValue(0);
  const spin = useSharedValue(0);
  const bob = useSharedValue(0);
  const tilt = useSharedValue(0);
  const sheen = useSharedValue(0);
  const pulse = useSharedValue(0);
  const orbA = useSharedValue(0);
  const orbB = useSharedValue(0);

  useEffect(() => {
    reveal.value = withTiming(1, { duration: 800, easing: Easing.out(Easing.cubic) });
    spin.value = withRepeat(withTiming(1, { duration: 5200, easing: Easing.linear }), -1, false);
    bob.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 2800, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 2800, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
    tilt.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 3600, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 3600, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
    sheen.value = withDelay(
      800,
      withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.quad) }), -1, false),
    );
    pulse.value = withRepeat(
      withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    orbA.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 3200, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 3200, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
    orbB.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 4100, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 4100, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
  }, [bob, orbA, orbB, pulse, reveal, sheen, spin, tilt]);

  // 3D card: perspective tilt + float + entrance scale
  const card3d = useAnimatedStyle(() => ({
    opacity: reveal.value,
    transform: [
      { perspective: 1000 },
      { rotateX: `${interpolate(tilt.value, [0, 1], [8, -8])}deg` },
      { rotateY: `${interpolate(tilt.value, [0, 1], [-12, 12])}deg` },
      { translateY: interpolate(bob.value, [0, 1], [10, -10]) },
      { scale: interpolate(reveal.value, [0, 1], [0.86, 1]) },
    ],
  }));

  // Specular sheen sweeping across the glass
  const sheenStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(sheen.value, [0, 1], [-230, 230]) }],
    opacity: interpolate(sheen.value, [0, 0.5, 1], [0, 1, 0]),
  }));

  // Rotating glow ring around the card
  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value * 360}deg` }],
  }));

  const ringDotStyle = useAnimatedStyle(() => ({
    opacity: 0.55 + pulse.value * 0.45,
    transform: [{ scale: 0.85 + pulse.value * 0.35 }],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: 0.22 + pulse.value * 0.24,
    transform: [{ scale: 0.94 + pulse.value * 0.16 }],
  }));

  const contentStyle = useAnimatedStyle(() => ({
    opacity: reveal.value,
    transform: [{ translateY: interpolate(reveal.value, [0, 1], [22, 0]) }],
  }));

  /* Logo entrance: rises with a spring-like ease and a subtle 3D flip-in. */
  const logoStyle = useAnimatedStyle(() => ({
    opacity: reveal.value,
    transform: [
      { perspective: 900 },
      { rotateX: `${interpolate(reveal.value, [0, 1], [24, 0])}deg` },
      { scale: interpolate(reveal.value, [0, 1], [0.7, 1]) },
      { translateY: interpolate(reveal.value, [0, 1], [26, 0]) },
    ],
  }));

  const orbAStyle = useAnimatedStyle(() => ({
    opacity: interpolate(orbA.value, [0, 1], [0.18, 0.55]),
    transform: [{ translateY: interpolate(orbA.value, [0, 1], [14, -14]) }],
  }));
  const orbBStyle = useAnimatedStyle(() => ({
    opacity: interpolate(orbB.value, [0, 1], [0.12, 0.42]),
    transform: [{ translateY: interpolate(orbB.value, [0, 1], [-12, 12]) }],
  }));

  const d1 = useAnimatedStyle(() => ({
    opacity: 0.25 + 0.75 * Math.abs(Math.sin(pulse.value * Math.PI)),
    transform: [{ translateY: -3 * Math.sin(pulse.value * Math.PI) }],
  }));
  const d2 = useAnimatedStyle(() => ({
    opacity: 0.25 + 0.75 * Math.abs(Math.sin((pulse.value + 0.28) * Math.PI)),
    transform: [{ translateY: -3 * Math.sin((pulse.value + 0.28) * Math.PI) }],
  }));
  const d3 = useAnimatedStyle(() => ({
    opacity: 0.25 + 0.75 * Math.abs(Math.sin((pulse.value + 0.56) * Math.PI)),
    transform: [{ translateY: -3 * Math.sin((pulse.value + 0.56) * Math.PI) }],
  }));

  /* Indeterminate shimmering progress bar under the dots. */
  const barValue = useSharedValue(0);
  useEffect(() => {
    barValue.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 900, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      false,
    );
  }, [barValue]);

  const barStyle = useAnimatedStyle(() => {
    const v = barValue.value;
    const width = 34 + Math.sin(v * Math.PI) * 86;
    const left = v < 0.5 ? v * 2 * (150 - width) : (1 - v) * 2 * (150 - width);
    return { width, transform: [{ translateX: left - 75 }] };
  });

  /* Rising sparkle particles for a magical feel. */
  const sparkle = useSharedValue(0);
  useEffect(() => {
    sparkle.value = withRepeat(withTiming(1, { duration: 3400, easing: Easing.linear }), -1, false);
  }, [sparkle]);

  const sparkleA = useAnimatedStyle(() => {
    const p = ((sparkle.value + 0) % 1 + 1) % 1;
    return {
      opacity: p < 0.15 ? p / 0.15 : p > 0.7 ? Math.max(0, (1 - p) / 0.3) : 1,
      transform: [
        { translateY: -p * 340 },
        { translateX: Math.sin(p * Math.PI * 2) * 16 },
        { scale: 0.5 + Math.sin(p * Math.PI) * 0.8 },
      ],
    };
  });
  const sparkleB = useAnimatedStyle(() => {
    const p = ((sparkle.value + 0.35) % 1 + 1) % 1;
    return {
      opacity: p < 0.15 ? p / 0.15 : p > 0.7 ? Math.max(0, (1 - p) / 0.3) : 1,
      transform: [
        { translateY: -p * 340 },
        { translateX: Math.sin((p + 0.35) * Math.PI * 2) * -22 },
        { scale: 0.4 + Math.sin(p * Math.PI) * 0.7 },
      ],
    };
  });
  const sparkleC = useAnimatedStyle(() => {
    const p = ((sparkle.value + 0.68) % 1 + 1) % 1;
    return {
      opacity: p < 0.15 ? p / 0.15 : p > 0.7 ? Math.max(0, (1 - p) / 0.3) : 1,
      transform: [
        { translateY: -p * 340 },
        { translateX: Math.sin((p + 0.68) * Math.PI * 2) * 12 },
        { scale: 0.45 + Math.sin(p * Math.PI) * 0.65 },
      ],
    };
  });

  return (
    <Animated.View style={[styles.root, { pointerEvents: 'auto' }]} exiting={FadeOut.duration(520)}>
      {/* Site background */}
      <LinearGradient
        colors={[C.bg, C.bgSoft, C.bg]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Red ambient bloom (site --primary-glow) */}
      <Animated.View style={[styles.bloom, glowStyle]} />
      <View style={styles.bloomSecondary} />
      <View style={styles.vignette} />

      {/* Floating glass orbs for depth */}
      <Animated.View style={[styles.orb, styles.orbLeft, orbAStyle]}>
        <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFill} />
        <View style={styles.orbTint} />
      </Animated.View>
      <Animated.View style={[styles.orb, styles.orbRight, orbBStyle]}>
        <BlurView intensity={26} tint="dark" style={StyleSheet.absoluteFill} />
        <View style={styles.orbTint} />
      </Animated.View>

      <Animated.View style={[styles.center, contentStyle]}>
        {/* Rising sparkles around the logo */}
        <View pointerEvents="none" style={styles.sparkleLayer}>
          <Animated.View style={[styles.sparkle, styles.sparkle1, sparkleA]} />
          <Animated.View style={[styles.sparkle, styles.sparkle2, sparkleB]} />
          <Animated.View style={[styles.sparkle, styles.sparkle3, sparkleC]} />
        </View>

        {/* Logo stage */}
        <View style={styles.logoArea}>
          {/* Soft red halo behind card */}
          <Animated.View style={[styles.halo, glowStyle]} />

          {/* Rotating outer ring with glowing dot */}
          <Animated.View style={[styles.ringOuter, ringStyle]}>
            <View style={styles.ringDash} />
            <Animated.View style={[styles.ringDot, ringDotStyle]} />
          </Animated.View>

          {/* 3D glass card */}
          <Animated.View style={[styles.cardShadow, card3d]}>
            <View style={styles.card}>
              {Platform.OS !== 'web' ? (
                <BlurView intensity={46} tint="dark" style={StyleSheet.absoluteFill} />
              ) : null}
              <View style={styles.cardFill}>
                <Image
                  source={ICON}
                  style={{ width: SIZE, height: SIZE }}
                  resizeMode="cover"
                />

                {/* Specular sweep */}
                <Animated.View style={[styles.sheenWrap, sheenStyle]} pointerEvents="none">
                  <LinearGradient
                    colors={[
                      'rgba(255,255,255,0)',
                      'rgba(255,255,255,0.30)',
                      'rgba(255,255,255,0)',
                    ]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.sheen}
                  />
                </Animated.View>

                {/* Top glass edge highlight */}
                <LinearGradient
                  colors={['rgba(255,255,255,0.38)', 'rgba(255,255,255,0)']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 0, y: 1 }}
                  style={styles.edgeTop}
                  pointerEvents="none"
                />
              </View>
            </View>
          </Animated.View>
        </View>

        {/* Calligraphy logo instead of the plain text */}
        <Animated.View style={[styles.logoWrap, logoStyle]}>
          <Image
            source={LOGO}
            style={{ width: 208, height: 76 }}
            resizeMode="contain"
            accessibilityLabel="جدیدوند"
          />
          {/* Glossy sweep over the logo */}
          <Animated.View style={[styles.sheenWrap, sheenStyle]} pointerEvents="none">
            <LinearGradient
              colors={[
                'rgba(255,255,255,0)',
                'rgba(255,255,255,0.45)',
                'rgba(255,255,255,0)',
              ]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.sheenLogo}
            />
          </Animated.View>
        </Animated.View>
        <View style={styles.enRow}>
          <Text style={styles.brandEn}>JADIDVAND</Text>
        </View>

        <Text style={styles.subtitle}>در حال آماده‌سازی...</Text>

        <View style={styles.dotsRow}>
          <Animated.View style={[styles.dot, d1]} />
          <Animated.View style={[styles.dot, d2]} />
          <Animated.View style={[styles.dot, d3]} />
        </View>

        {/* Shimmering progress bar */}
        <View style={styles.barTrack}>
          <Animated.View style={[styles.barFill, barStyle]} />
        </View>
      </Animated.View>

      <Text style={styles.footer}>کربلایی محمدرضا جدیدوند</Text>
    </Animated.View>
  );
}

const RING = SIZE + 64;

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.bg,
    zIndex: 999,
    overflow: 'hidden',
  },
  bloom: {
    position: 'absolute',
    width: 420,
    height: 420,
    borderRadius: 210,
    backgroundColor: 'rgba(215, 25, 32, 0.16)',
  },
  bloomSecondary: {
    position: 'absolute',
    top: '14%',
    right: '-14%',
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(239, 51, 64, 0.07)',
  },
  vignette: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    borderWidth: 0,
    borderRadius: 0,
    // subtle dark edges so the glass reads against the page
    shadowColor: '#000',
    shadowOpacity: 0.6,
    shadowRadius: 60,
    elevation: 0,
  },
  orb: {
    position: 'absolute',
    borderRadius: 999,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  orbLeft: { width: 120, height: 120, left: 34, top: '20%' },
  orbRight: { width: 92, height: 92, right: 40, bottom: '24%' },
  orbTint: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(18,18,24,0.55)',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  logoArea: {
    width: RING + 34,
    height: RING + 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 30,
  },
  halo: {
    position: 'absolute',
    width: SIZE + 40,
    height: SIZE + 40,
    borderRadius: 70,
    backgroundColor: 'rgba(239, 51, 64, 0.22)',
  },
  ringOuter: {
    position: 'absolute',
    width: RING,
    height: RING,
    borderRadius: RING / 2,
    borderWidth: 1,
    borderColor: 'rgba(239, 51, 64, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringDash: {
    position: 'absolute',
    width: RING - 26,
    height: RING - 26,
    borderRadius: (RING - 26) / 2,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  ringDot: {
    position: 'absolute',
    top: -4,
    left: '50%',
    marginLeft: -5,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: C.redBright,
    shadowColor: C.red,
    shadowOpacity: 0.95,
    shadowRadius: 10,
    elevation: 6,
  },
  cardShadow: {
    shadowColor: C.red,
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.35,
    shadowRadius: 32,
    elevation: 18,
  },
  card: {
    width: SIZE,
    height: SIZE,
    borderRadius: 44,
    overflow: 'hidden',
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    backgroundColor: Platform.OS === 'web' ? C.glass : 'transparent',
  },
  cardFill: {
    flex: 1,
    backgroundColor: Platform.OS === 'web' ? 'rgba(18,18,24,0.35)' : C.glass,
  },
  sheenWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheen: {
    width: 70,
    height: 260,
    transform: [{ rotate: '22deg' }],
    opacity: 0.85,
  },
  edgeTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 60,
  },
  brandFa: {
    fontSize: 40,
    color: C.white,
    fontFamily: 'Vazirmatn_700Bold',
    textAlign: 'center',
  },
  logoWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  sheenLogo: {
    width: 56,
    height: 120,
    transform: [{ rotate: '22deg' }],
    opacity: 0.9,
  },
  enRow: {
    marginTop: 8,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(239, 51, 64, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 51, 64, 0.30)',
    overflow: 'hidden',
  },
  brandEn: {
    fontSize: 12,
    color: C.redBright,
    letterSpacing: 7,
    fontFamily: 'Vazirmatn_500Medium',
    textAlign: 'center',
  },
  subtitle: {
    marginTop: 20,
    fontSize: 13,
    color: C.muted,
    fontFamily: 'Vazirmatn_400Regular',
    textAlign: 'center',
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
    alignItems: 'center',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: C.red,
  },
  sparkleLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '18%',
    bottom: '10%',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  sparkle: {
    position: 'absolute',
    bottom: 0,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ff8a95',
    shadowColor: C.redBright,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.95,
    shadowRadius: 8,
    elevation: 6,
  },
  sparkle1: { marginLeft: -66 },
  sparkle2: { marginLeft: 58 },
  sparkle3: { marginLeft: 14 },
  barTrack: {
    width: 150,
    height: 4,
    borderRadius: 2,
    marginTop: 16,
    backgroundColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  barFill: {
    position: 'absolute',
    left: 75,
    height: 4,
    borderRadius: 2,
    backgroundColor: C.redBright,
    shadowColor: C.redBright,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 8,
  },
  footer: {
    position: 'absolute',
    bottom: 40,
    fontSize: 11,
    color: 'rgba(139, 145, 153, 0.85)',
    fontFamily: 'Vazirmatn_400Regular',
    textAlign: 'center',
    paddingHorizontal: 24,
  },
});

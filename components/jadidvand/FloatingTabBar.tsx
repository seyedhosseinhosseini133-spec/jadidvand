import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { CalendarDays, Headphones, Home, Menu, PlaySquare } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Dimensions, I18nManager, Platform, Pressable, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeColor } from 'heroui-native';
import { useUniwind } from 'uniwind';

interface TabRoute {
  key: string;
  name: string;
  params?: object;
}

interface FloatingTabBarProps {
  state: {
    index: number;
    routes: TabRoute[];
  };
  navigateToTab?: (routeKey: string) => void;
  navigation?: {
    emit: (event: { type: 'tabPress'; target: string; canPreventDefault: true }) => {
      defaultPrevented: boolean;
    };
    navigate: (name: string, params?: object) => void;
  };
}

const TAB_CONFIG: Record<string, { label: string; icon: typeof Home }> = {
  '(home)': { label: 'خانه', icon: Home },
  audios: { label: 'صوت‌ها', icon: Headphones },
  videos: { label: 'ویدئوها', icon: PlaySquare },
  ceremonies: { label: 'مراسمات', icon: CalendarDays },
  more: { label: 'بیشتر', icon: Menu },
};

/* Compact metrics — one floating iOS-style capsule (icons only, no labels). */
const INNER_PAD = 4;
const BOX = 34;
const BOX_RADIUS = 12;
const ROW_PAD = 3;
const ROW_H = 42;
const TRAIL_W = 72;

/* When the system locale is RTL (Persian), React Native moves every `left`
   style prop to `start` before layout — which mirrors the bar and anchors the
   sliding key to the wrong edge (it disappears off-screen). Authoring the
   opposite side cancels that swap: the value always resolves to the physical
   left edge, so the bar looks identical in Persian and English. */
function physLeft(x: number): { left?: number; right?: number } {
  return I18nManager.isRTL ? { right: x } : { left: x };
}

/**
 * One tab item: icon in a 3D-lifted slot + label. The red key itself is a
 * single element owned by the bar that slides between items, so the icon
 * always ends up centered inside it.
 */
function TabItem({
  label,
  Icon,
  isFocused,
  muted,
  onPress,
}: {
  label: string;
  Icon: typeof Home;
  isFocused: boolean;
  muted: string;
  onPress: () => void;
}) {
  const focus = useSharedValue(isFocused ? 1 : 0);
  const pop = useSharedValue(1);
  const press = useSharedValue(1);
  const ripple = useSharedValue(0);

  /* Spring between idle and active — the slight overshoot reads as a pop. */
  useEffect(() => {
    focus.value = withSpring(isFocused ? 1 : 0, { damping: 11, stiffness: 240, mass: 0.6 });
  }, [isFocused, focus]);

  /* Extra bounce only when this tab just became active. */
  useEffect(() => {
    if (isFocused) {
      pop.value = withSequence(
        withTiming(1.16, { duration: 150, easing: Easing.out(Easing.quad) }),
        withSpring(1, { damping: 10, stiffness: 260, mass: 0.5 }),
      );
    } else {
      pop.value = 1;
    }
  }, [isFocused, pop]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: (0.93 + focus.value * 0.09) * pop.value * press.value }],
    opacity: 0.72 + focus.value * 0.28,
  }));

  /* Soft tap ripple — exactly 0 at rest, blooms and fades once per tap. */
  const rippleStyle = useAnimatedStyle(() => ({
    opacity: 0.55 * Math.sin(Math.min(1, ripple.value) * Math.PI),
    transform: [{ scale: 0.45 + ripple.value * 1.4 }],
  }));

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => {
        press.value = withTiming(0.85, { duration: 90, easing: Easing.out(Easing.quad) });
        ripple.value = 0;
        ripple.value = withTiming(1, { duration: 460, easing: Easing.out(Easing.quad) });
      }}
      onPressOut={() => {
        press.value = withSpring(1, { damping: 11, stiffness: 320, mass: 0.5 });
      }}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isFocused }}
      style={{
        flex: 1,
        position: 'relative',
        zIndex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 1,
      }}
    >
      {/* 34×34 slot — a circular shadow lifts the icon off the surface (3D)
          without drawing a square box behind it. */}
      <View
        style={{
          width: BOX,
          height: BOX,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: BOX / 2,
          boxShadow: isFocused
            ? '0 4px 10px rgba(0, 0, 0, 0.55)'
            : '0 2px 5px rgba(0, 0, 0, 0.4)',
        }}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              left: -7,
              right: -7,
              top: -7,
              bottom: -7,
              borderRadius: BOX_RADIUS + 7,
              backgroundColor: 'rgba(255, 255, 255, 0.85)',
            },
            rippleStyle,
          ]}
        />
        <Animated.View style={iconStyle}>
          <Icon
            size={18}
            color={isFocused ? '#FFFFFF' : muted}
            strokeWidth={isFocused ? 2.4 : 1.8}
          />
        </Animated.View>
      </View>
    </Pressable>
  );
}

export function FloatingTabBar({ state, navigateToTab, navigation }: FloatingTabBarProps) {
  const insets = useSafeAreaInsets();
  const { theme } = useUniwind();
  const isDark = theme === 'dark';
  const [, muted] = useThemeColor(['accent', 'muted']);

  const bottomPad = Math.max(insets.bottom, 8);

  /* Row width — needed to position the sliding key and the light sweep.
     Seeded from the window width (the bar spans window minus its 12px side
     insets) so the very first frame already has a sane value; onLayout
     refines it. */
  const [rowW, setRowW] = useState(() => Dimensions.get('window').width - 24);

  /* Entrance: the bar rises from the bottom with a spring. */
  const enter = useSharedValue(0);
  useEffect(() => {
    enter.value = withSpring(1, { damping: 16, stiffness: 130, mass: 0.9 });
    return () => {
      cancelAnimation(enter);
    };
  }, [enter]);
  const barStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateY: (1 - enter.value) * 46 }],
  }));

  const tabs: {
    key: string;
    name: string;
    label: string;
    Icon: typeof Home;
    isFocused: boolean;
  }[] = [];
  state.routes.forEach((route, index) => {
    const cfg = TAB_CONFIG[route.name];
    if (cfg) {
      tabs.push({
        key: route.key,
        name: route.name,
        label: cfg.label,
        Icon: cfg.icon,
        isFocused: state.index === index,
      });
    }
  });

  const n = tabs.length;
  const itemW = rowW > 0 && n > 0 ? (rowW - INNER_PAD * 2) / n : 0;
  const activeIndex = Math.max(0, tabs.findIndex((t) => t.isFocused));

  /* The whole choreography of a tab change:
     - the key springs to its new slot,
     - it stretches like liquid while travelling, then snaps back,
     - a soft glow trail follows with a slower spring (motion smear),
     - the key sinks 2.5px onto its base and rises again,
     - a single shine sweeps across its face. */
  const slide = useSharedValue(0);
  const stretch = useSharedValue(0);
  const trailPos = useSharedValue(0);
  const pressY = useSharedValue(0);
  const shine = useSharedValue(0);
  useEffect(() => {
    slide.value = withSpring(activeIndex, { damping: 15, stiffness: 180, mass: 0.7 });
    trailPos.value = withSpring(activeIndex, { damping: 19, stiffness: 105, mass: 0.9 });
    stretch.value = 0;
    stretch.value = withSequence(
      withTiming(1, { duration: 140, easing: Easing.out(Easing.quad) }),
      withSpring(0, { damping: 9, stiffness: 250, mass: 0.5 }),
    );
    pressY.value = withSequence(
      withTiming(2.5, { duration: 110, easing: Easing.out(Easing.quad) }),
      withSpring(0, { damping: 10, stiffness: 300, mass: 0.5 }),
    );
    shine.value = 0;
    shine.value = withDelay(
      160,
      withTiming(1, { duration: 620, easing: Easing.out(Easing.cubic) }),
    );
  }, [activeIndex, slide, stretch, trailPos, pressY, shine]);

  /* Breathing halo behind the key. */
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.value = withRepeat(
      withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
    return () => {
      cancelAnimation(pulse);
    };
  }, [pulse]);

  /* Gentle light travelling along the top hairline. */
  const sweep = useSharedValue(-70);
  useEffect(() => {
    if (rowW > 0) {
      sweep.value = -70;
      sweep.value = withRepeat(
        withTiming(rowW + 20, { duration: 3400, easing: Easing.linear }),
        -1,
        false,
      );
    }
    return () => {
      cancelAnimation(sweep);
    };
  }, [rowW, sweep]);

  /* Position of the liquid key: springs to the slot, stretches in transit. */
  const boxStyle = useAnimatedStyle(() => {
    if (itemW <= 0) {
      return { opacity: 0, transform: [{ translateX: 0 }] };
    }
    const x = INNER_PAD + (n - 1 - slide.value) * itemW + (itemW - BOX) / 2;
    const s = stretch.value;
    return {
      opacity: 1,
      transform: [
        { translateX: x - s * 8 },
        { translateY: pressY.value },
        { scaleX: 1 + s * 0.48 },
        { scaleY: 1 - s * 0.15 },
      ],
    };
  }, [itemW, n]);

  /* The glow trail follows with a lag, smearing the motion behind the key. */
  const trailStyle = useAnimatedStyle(() => {
    if (itemW <= 0) {
      return { opacity: 0, transform: [{ translateX: 0 }] };
    }
    const x = INNER_PAD + (n - 1 - trailPos.value) * itemW + (itemW - TRAIL_W) / 2;
    return {
      opacity: 0.55,
      transform: [{ translateX: x }],
    };
  }, [itemW, n]);

  const glowStyle = useAnimatedStyle(() => ({
    opacity: 0.3 + pulse.value * 0.35,
    transform: [{ scale: 0.93 + pulse.value * 0.12 }],
  }));

  const shineStyle = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, shine.value));
    return {
      opacity: Math.sin(p * Math.PI) * 0.7,
      transform: [{ translateX: -50 + p * 118 }, { rotate: '16deg' }],
    };
  });

  const sweepStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: sweep.value }],
  }));

  const underGlowStyle = useAnimatedStyle(() => ({
    opacity: 0.28 + pulse.value * 0.3,
  }));

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: 12,
        right: 12,
        bottom: bottomPad,
        zIndex: 50,
      }}
    >
      {/* Soft red pool of light under the capsule */}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            left: 28,
            right: 28,
            bottom: -6,
            height: 22,
            borderRadius: 11,
            overflow: 'hidden',
          },
          underGlowStyle,
        ]}
      >
        <LinearGradient
          colors={['rgba(239,51,64,0.85)', 'rgba(239,51,64,0)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={{ flex: 1 }}
        />
      </Animated.View>

      <Animated.View
        style={[
          {
            borderRadius: 26,
            shadowColor: '#000000',
            shadowOffset: { width: 0, height: 12 },
            shadowOpacity: isDark ? 0.65 : 0.18,
            shadowRadius: 26,
            elevation: 16,
          },
          barStyle,
        ]}
      >
        <View
          style={{
            borderRadius: 26,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: isDark ? 'rgba(255, 255, 255, 0.13)' : 'rgba(18, 18, 22, 0.09)',
            backgroundColor:
              Platform.OS === 'web'
                ? isDark
                  ? 'rgba(14, 15, 18, 0.95)'
                  : 'rgba(255, 255, 255, 0.96)'
                : /* Native: a mostly solid capsule with just a hint of live
                     blur on top — less glassy than a fully transparent base. */
                  isDark
                    ? 'rgba(14, 15, 18, 0.9)'
                    : 'rgba(255, 255, 255, 0.9)',
          }}
        >
          {Platform.OS !== 'web' ? (
            <BlurView
              intensity={22}
              tint={isDark ? 'dark' : 'light'}
              style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
            />
          ) : null}

          {/* Glossy top edge + shaded bottom curve: capsule reads as 3D */}
          <View
            pointerEvents="none"
            style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 7 }}
          >
            <LinearGradient
              colors={['rgba(255,255,255,0.16)', 'rgba(255,255,255,0)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={{ flex: 1 }}
            />
          </View>
          <View
            pointerEvents="none"
            style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 14 }}
          >
            <LinearGradient
              colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.38)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={{ flex: 1 }}
            />
          </View>

          <View
            onLayout={(e) => setRowW(e.nativeEvent.layout.width)}
            style={{
              /* Fixed height + absolutely positioned items: the visual order is
                 pinned to explicit left offsets, so RTL system locales (which
                 flip flex `row`/`row-reverse`) can never mirror the bar or
                 desync it from the sliding key's left-based math. */
              height: ROW_H,
              paddingHorizontal: INNER_PAD,
              position: 'relative',
            }}
          >
            {/* Lagging glow trail behind the key */}
            <Animated.View
              pointerEvents="none"
              style={[
                {
                  position: 'absolute',
                  ...physLeft(0),
                  top: ROW_PAD + 2,
                  width: TRAIL_W,
                  height: BOX - 4,
                  borderRadius: (BOX - 4) / 2,
                  overflow: 'hidden',
                  zIndex: 0,
                },
                trailStyle,
              ]}
            >
              <LinearGradient
                colors={[
                  'rgba(239,51,64,0)',
                  'rgba(239,51,64,0.85)',
                  'rgba(239,51,64,0)',
                ]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{ flex: 1 }}
              />
            </Animated.View>

            {/* The liquid red key (single element, slides between items) */}
            <Animated.View
              pointerEvents="none"
              style={[
                {
                  position: 'absolute',
                  ...physLeft(0),
                  top: ROW_PAD + 1,
                  width: BOX,
                  height: BOX,
                  zIndex: 0,
                },
                boxStyle,
              ]}
            >
              {/* Breathing halo */}
              <Animated.View
                style={[
                  {
                    position: 'absolute',
                    left: -6,
                    right: -6,
                    top: -6,
                    bottom: -6,
                    borderRadius: BOX_RADIUS + 6,
                    backgroundColor: 'rgba(239, 51, 64, 0.5)',
                  },
                  glowStyle,
                ]}
              />
              {/* 3D side face — the key looks raised above the bar */}
              <View
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: 4,
                  bottom: -4,
                  borderRadius: BOX_RADIUS,
                  backgroundColor: '#5C090D',
                }}
              />
              <View
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: 0,
                  bottom: 0,
                  borderRadius: BOX_RADIUS,
                  overflow: 'hidden',
                  shadowColor: '#000000',
                  shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: 0.55,
                  shadowRadius: 12,
                  elevation: 10,
                }}
              >
                <LinearGradient
                  colors={['#a90f15', '#ef3340', '#ff4654']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
                />
                {/* Top glass edge */}
                <LinearGradient
                  colors={['rgba(255,255,255,0.35)', 'rgba(255,255,255,0)']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 0, y: 1 }}
                  style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 10 }}
                />
                {/* Single shine sweep across the face on every change */}
                <Animated.View
                  pointerEvents="none"
                  style={[
                    { position: 'absolute', ...physLeft(0), top: -21, width: 30, height: 76 },
                    shineStyle,
                  ]}
                >
                  <LinearGradient
                    colors={[
                      'rgba(255,255,255,0)',
                      'rgba(255,255,255,0.65)',
                      'rgba(255,255,255,0)',
                    ]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={{ flex: 1, borderRadius: 15 }}
                  />
                </Animated.View>
              </View>
            </Animated.View>

            {tabs.map((tab, i) => (
              <View
                key={tab.key}
                style={{
                  position: 'absolute',
                  /* Same physical-left mapping the key uses: index 0 sits at
                     the right end (Persian reading order) on every platform,
                     regardless of how RN swaps `left`/`right` for RTL. */
                  ...physLeft(INNER_PAD + (n - 1 - i) * itemW),
                  width: itemW,
                  top: 0,
                  bottom: 0,
                  zIndex: 1,
                }}
              >
                <TabItem
                  label={tab.label}
                  Icon={tab.Icon}
                  isFocused={tab.isFocused}
                  muted={muted}
                  onPress={() => {
                    if (tab.isFocused) return;
                    void Haptics.selectionAsync();
                    if (navigateToTab) {
                      navigateToTab(tab.key);
                      return;
                    }
                    if (navigation) {
                      const event = navigation.emit({
                        type: 'tabPress',
                        target: tab.key,
                        canPreventDefault: true,
                      });
                      if (!event.defaultPrevented) {
                        navigation.navigate(tab.name);
                      }
                    }
                  }}
                />
              </View>
            ))}
          </View>

          {/* Red hairline on the top edge with one gentle travelling light */}
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 24,
              right: 24,
              top: 0,
              height: 2,
              overflow: 'hidden',
            }}
          >
            <LinearGradient
              colors={['rgba(239,51,64,0)', 'rgba(239,51,64,0.9)', 'rgba(239,51,64,0)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
            />
            <Animated.View
              pointerEvents="none"
              style={[
                { position: 'absolute', left: 0, top: 0, width: 64, height: 2 },
                sweepStyle,
              ]}
            >
              <LinearGradient
                colors={[
                  'rgba(255,255,255,0)',
                  'rgba(255,190,195,0.95)',
                  'rgba(255,255,255,0)',
                ]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{ flex: 1 }}
              />
            </Animated.View>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

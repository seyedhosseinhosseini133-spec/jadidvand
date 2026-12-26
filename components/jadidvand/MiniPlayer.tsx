import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { Pause, Play, SkipForward, X } from 'lucide-react-native';
import { useEffect } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeColor } from 'heroui-native';
import { useUniwind } from 'uniwind';

import { usePlayerStore } from '@/lib/playerStore';
import { writeShared } from '@/lib/sharedValue';

export function MiniPlayer() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useUniwind();
  const isDark = theme === 'dark';
  const [foreground, muted] = useThemeColor(['foreground', 'muted']);

  const currentTrack = usePlayerStore((s) => s.currentTrack);
  /* The store keeps the last track after clearing so the card can animate
     out with its content instead of vanishing abruptly. */
  const lastTrack = usePlayerStore((s) => s.lastTrack);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const isLoading = usePlayerStore((s) => s.isLoading);
  const position = usePlayerStore((s) => s.position);
  const duration = usePlayerStore((s) => s.duration);
  const queueLength = usePlayerStore((s) => s.queue.length);
  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause);
  const playNext = usePlayerStore((s) => s.playNext);
  const stopAndClear = usePlayerStore((s) => s.stopAndClear);

  /* Open/close animation: springs in when a track starts, slides + fades out
     when the player is cleared. */
  const show = useSharedValue(0);

  useEffect(() => {
    if (currentTrack) {
      show.value = withSpring(1, { damping: 16, stiffness: 150, mass: 0.8 });
    } else {
      show.value = withTiming(0, { duration: 300, easing: Easing.in(Easing.cubic) });
    }
  }, [currentTrack, show]);

  const cardStyle = useAnimatedStyle(() => ({
    opacity: show.value,
    transform: [
      { translateY: (1 - show.value) * 64 },
      { scale: 0.9 + show.value * 0.1 },
    ],
  }));

  const playPop = useSharedValue(1);
  const playPopStyle = useAnimatedStyle(() => ({ transform: [{ scale: playPop.value }] }));

  const displayTrack = currentTrack ?? lastTrack;
  if (!displayTrack) return null;

  const progress = duration > 0 ? Math.min(1, Math.max(0, position / duration)) : 0;
  const bottomOffset = Math.max(insets.bottom, 10) + 74;

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: 14,
        right: 14,
        bottom: bottomOffset,
        zIndex: 40,
      }}
    >
      <Animated.View
        pointerEvents={currentTrack ? 'auto' : 'none'}
        style={[
          {
            borderRadius: 20,
            shadowColor: '#000000',
            shadowOffset: { width: 0, height: 10 },
            shadowOpacity: isDark ? 0.5 : 0.16,
            shadowRadius: 20,
            elevation: 10,
          },
          cardStyle,
        ]}
      >
        <View
          style={{
            borderRadius: 20,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: isDark ? 'rgba(239, 51, 64, 0.34)' : 'rgba(239, 51, 64, 0.28)',
            backgroundColor:
              Platform.OS === 'web'
                ? isDark
                  ? 'rgba(18, 19, 22, 0.94)'
                  : 'rgba(255, 255, 255, 0.95)'
                : 'transparent',
          }}
        >
          {Platform.OS !== 'web' ? (
            <BlurView
              intensity={42}
              tint={isDark ? 'dark' : 'light'}
              style={{ position: 'absolute', inset: 0 }}
            />
          ) : null}

          {/* Progress hairline */}
          <View
            style={{
              height: 2.5,
              width: '100%',
              backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
            }}
          >
            <View
              style={{
                height: '100%',
                width: `${progress * 100}%`,
                backgroundColor: '#ef3340',
                shadowColor: '#ef3340',
                shadowOffset: { width: 0, height: 0 },
                shadowOpacity: 0.9,
                shadowRadius: 6,
              }}
            />
          </View>

          <Pressable
            onPress={() => router.push('/player')}
            style={{
              flexDirection: 'row-reverse',
              alignItems: 'center',
              paddingHorizontal: 12,
              paddingVertical: 10,
              gap: 10,
              backgroundColor:
                Platform.OS === 'web'
                  ? 'transparent'
                  : isDark
                    ? 'rgba(18, 20, 25, 0.72)'
                    : 'rgba(255, 255, 255, 0.78)',
            }}
          >
            <Image
              source={{ uri: displayTrack.thumbnail }}
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                backgroundColor: isDark ? '#1A1C22' : '#E8E4DC',
              }}
              resizeMode="cover"
            />

            <View style={{ flex: 1, alignItems: 'flex-end' }}>
              <Text
                numberOfLines={1}
                className="font-vazir-semibold"
                style={{ color: foreground, fontSize: 13, textAlign: 'right' }}
              >
                {displayTrack.title}
              </Text>
              <Text
                numberOfLines={1}
                className="font-vazir"
                style={{ color: muted, fontSize: 11, marginTop: 1, textAlign: 'right' }}
              >
                {displayTrack.style || 'کربلایی محمدرضا جدیدوند'}
              </Text>
            </View>

            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 4 }}>
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  void Haptics.selectionAsync();
                  writeShared(playPop, () =>
                    withSpring(0.86, { damping: 12, stiffness: 380 }),
                  );
                  togglePlayPause();
                }}
                onPressOut={() => {
                  writeShared(playPop, () => withSpring(1, { damping: 10, stiffness: 260 }));
                }}
                hitSlop={8}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: '#ef3340',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Animated.View style={playPopStyle}>
                  {isLoading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : isPlaying ? (
                    <Pause size={16} color="#FFFFFF" fill="#FFFFFF" strokeWidth={2} />
                  ) : (
                    <Play size={16} color="#FFFFFF" fill="#FFFFFF" strokeWidth={2} />
                  )}
                </Animated.View>
              </Pressable>

              {queueLength > 1 ? (
                <Pressable
                  onPress={(e) => {
                    e.stopPropagation();
                    void Haptics.selectionAsync();
                    void playNext();
                  }}
                  hitSlop={8}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <SkipForward size={17} color={foreground} strokeWidth={1.9} />
                </Pressable>
              ) : null}

              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  void Haptics.selectionAsync();
                  stopAndClear();
                }}
                hitSlop={8}
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={16} color={muted} strokeWidth={1.9} />
              </Pressable>
            </View>
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

import * as Haptics from 'expo-haptics';
import { Heart, Pause, Play, Volume2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeInUp,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useThemeColor } from 'heroui-native';
import { useUniwind } from 'uniwind';

import { GlassCard } from '@/components/jadidvand/GlassCard';
import type { AudioItem } from '@/lib/jadidvandTypes';
import { usePlayerStore } from '@/lib/playerStore';
import { writeShared } from '@/lib/sharedValue';
import { useUserStore } from '@/lib/userStore';

/* Small hearts that float up from the heart button when you like an audio. */
const LIKE_HEARTS = [
  { id: 'l1', delay: 0, dx: -13, rise: 30, size: 13, rotate: -22, color: '#ff4654' },
  { id: 'l2', delay: 0.12, dx: 9, rise: 36, size: 11, rotate: 18, color: '#ff8a95' },
  { id: 'l3', delay: 0.24, dx: -1, rise: 26, size: 14, rotate: -8, color: '#ff6b76' },
  { id: 'l4', delay: 0.36, dx: 15, rise: 32, size: 10, rotate: 26, color: '#ffb3ba' },
] as const;

function LikeFloatHeart({
  progress,
  delay,
  dx,
  rise,
  size,
  rotate,
  color,
}: {
  progress: SharedValue<number>;
  delay: number;
  dx: number;
  rise: number;
  size: number;
  rotate: number;
  color: string;
}) {
  const style = useAnimatedStyle(() => {
    const span = 1 - delay;
    const p = Math.min(1, Math.max(0, (progress.value - delay) / span));
    const fadeIn = Math.min(1, p * 7);
    const fadeOut = p > 0.65 ? Math.max(0, (1 - p) / 0.35) : 1;
    return {
      opacity: fadeIn * fadeOut,
      transform: [
        { translateX: dx + 8 * Math.sin(p * Math.PI * 2) },
        { translateY: -rise * p },
        { scale: 0.5 + Math.sin(p * Math.PI) * 0.55 },
        { rotate: `${rotate * p}deg` },
      ],
    };
  }, [delay, dx, rise, rotate]);

  return (
    <Animated.View style={[{ position: 'absolute', bottom: 0 }, style]}>
      <Heart size={size} color={color} fill={color} strokeWidth={1.5} />
    </Animated.View>
  );
}

/** Animated like burst for the audio heart button (1.1s). */
function AudioLikeBurst({ trigger }: { trigger: number }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    if (trigger === 0) return;
    progress.value = 0;
    progress.value = withDelay(20, withTiming(1, { duration: 1100, easing: Easing.linear }));
  }, [trigger, progress]);

  if (trigger === 0) return null;

  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: -24,
        right: -24,
        top: -26,
        bottom: -4,
        alignItems: 'center',
        justifyContent: 'flex-end',
      }}
    >
      {LIKE_HEARTS.map((h) => (
        <LikeFloatHeart key={h.id} progress={progress} {...h} />
      ))}
    </View>
  );
}

interface AudioRowProps {
  item: AudioItem;
  queue?: AudioItem[];
  onOpenPlayer?: () => void;
}

export function AudioRow({ item, queue, onOpenPlayer }: AudioRowProps) {
  const { theme } = useUniwind();
  const isDark = theme === 'dark';
  const [accent, muted, foreground] = useThemeColor(['accent', 'muted', 'foreground']);

  const currentTrackId = usePlayerStore((s) => s.currentTrack?.id);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const isLoading = usePlayerStore((s) => s.isLoading);
  const playTrack = usePlayerStore((s) => s.playTrack);

  const isFavorite = useUserStore((s) => s.favoriteAudios.some((a) => a.id === item.id));
  const toggleFavoriteAudio = useUserStore((s) => s.toggleFavoriteAudio);

  const isCurrent = currentTrackId === item.id;
  const isCurrentPlaying = isCurrent && isPlaying;
  const isCurrentLoading = isCurrent && isLoading;

  const [burst, setBurst] = useState(0);
  const heartPop = useSharedValue(1);
  const heartPopStyle = useAnimatedStyle(() => ({ transform: [{ scale: heartPop.value }] }));

  const handlePlay = () => {
    void Haptics.selectionAsync();
    void playTrack(item, queue);
  };

  const handleToggleFav = () => {
    void Haptics.selectionAsync();
    const willFavorite = !isFavorite;
    toggleFavoriteAudio(item);
    if (willFavorite) {
      setBurst((b) => b + 1);
      writeShared(heartPop, () =>
        withSequence(
          withSpring(1.4, { damping: 9, stiffness: 340 }),
          withSpring(1, { damping: 12 }),
        ),
      );
    }
  };

  return (
    <Animated.View entering={FadeInUp.duration(340)}>
    <GlassCard elevated={isCurrent} rounded={20} className="mb-3">
      <Pressable
        onPress={() => {
          if (isCurrent && onOpenPlayer) {
            onOpenPlayer();
          } else {
            handlePlay();
          }
        }}
        style={{
          flexDirection: 'row-reverse',
          alignItems: 'center',
          padding: 12,
          gap: 12,
        }}
      >
        {/* Artwork */}
        <View style={{ position: 'relative' }}>
          <Image
            source={{ uri: item.thumbnail }}
            style={{
              width: 54,
              height: 54,
              borderRadius: 14,
              backgroundColor: isDark ? '#1A1C22' : '#E8E4DC',
            }}
            resizeMode="cover"
          />
          {isCurrentPlaying ? (
            <View
              style={{
                position: 'absolute',
                inset: 0,
                borderRadius: 14,
                backgroundColor: 'rgba(0,0,0,0.45)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Volume2 size={20} color={accent} strokeWidth={2} />
            </View>
          ) : null}
        </View>

        {/* Title & style */}
        <View style={{ flex: 1, alignItems: 'flex-end' }}>
          <Text
            numberOfLines={2}
            className="font-vazir-semibold"
            style={{
              color: isCurrent ? accent : foreground,
              fontSize: 14,
              lineHeight: 22,
              textAlign: 'right',
            }}
          >
            {item.title}
          </Text>
          <View
            style={{
              flexDirection: 'row-reverse',
              alignItems: 'center',
              gap: 6,
              marginTop: 4,
            }}
          >
            <View
              style={{
                paddingHorizontal: 8,
                paddingVertical: 2,
                borderRadius: 999,
                backgroundColor: isDark ? 'rgba(239, 51, 64, 0.16)' : 'rgba(239, 51, 64, 0.1)',
              }}
            >
              <Text
                numberOfLines={1}
                className="font-vazir-medium"
                style={{
                  color: accent,
                  fontSize: 11,
                }}
              >
                {item.style || 'مداحی'}
              </Text>
            </View>
            {isCurrent ? (
              <Text numberOfLines={1} className="font-vazir" style={{ color: muted, fontSize: 11 }}>
                {isCurrentLoading
                  ? 'در حال بارگذاری...'
                  : isCurrentPlaying
                    ? 'در حال پخش'
                    : 'متوقف شده'}
              </Text>
            ) : null}
          </View>
        </View>

        {/* Actions (Favorite + Play/Pause) */}
        <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6 }}>
          <Pressable
            onPress={handlePlay}
            hitSlop={8}
            accessibilityLabel={isCurrentPlaying ? 'توقف' : 'پخش'}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: isCurrent
                ? accent
                : isDark
                  ? 'rgba(255, 255, 255, 0.09)'
                  : 'rgba(0, 0, 0, 0.06)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {isCurrentLoading ? (
              <ActivityIndicator size="small" color={isCurrent ? '#FFFFFF' : accent} />
            ) : isCurrentPlaying ? (
              <Pause size={18} color="#FFFFFF" fill="#FFFFFF" strokeWidth={2} />
            ) : (
              <Play
                size={18}
                color={isCurrent ? '#FFFFFF' : foreground}
                fill={isCurrent ? '#FFFFFF' : foreground}
                strokeWidth={2}
              />
            )}
          </Pressable>

          {/* Like (animated heart burst) */}
          <View style={{ width: 34, height: 34, alignItems: 'center', justifyContent: 'center' }}>
            <AudioLikeBurst trigger={burst} />
            <Pressable
              onPress={handleToggleFav}
              hitSlop={8}
              accessibilityLabel="نشان کردن"
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Animated.View style={heartPopStyle}>
                <Heart
                  size={18}
                  color={isFavorite ? '#ff4654' : muted}
                  fill={isFavorite ? '#ff4654' : 'transparent'}
                  strokeWidth={1.8}
                />
              </Animated.View>
            </Pressable>
          </View>
        </View>
      </Pressable>
    </GlassCard>
    </Animated.View>
  );
}

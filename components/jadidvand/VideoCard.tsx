import * as Haptics from 'expo-haptics';
import { Heart, Play } from 'lucide-react-native';
import { useEffect } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import { useThemeColor } from 'heroui-native';

import { GlassCard } from '@/components/jadidvand/GlassCard';
import type { VideoItem } from '@/lib/jadidvandTypes';
import { writeShared } from '@/lib/sharedValue';
import { useUserStore } from '@/lib/userStore';

interface VideoCardProps {
  item: VideoItem;
  onPress: () => void;
  compact?: boolean;
  /** Position in the list, used to stagger the entrance animation. */
  index?: number;
}

export function VideoCard({ item, onPress, compact = false, index = 0 }: VideoCardProps) {
  const [accent, foreground] = useThemeColor(['accent', 'foreground']);

  const isFavorite = useUserStore((s) => s.favoriteVideos.some((v) => v.id === item.id));
  const toggleFavoriteVideo = useUserStore((s) => s.toggleFavoriteVideo);

  const imageHeight = compact ? 132 : 168;

  const pressScale = useSharedValue(1);
  const heartPop = useSharedValue(1);

  const cardStyle = useAnimatedStyle(() => ({ transform: [{ scale: pressScale.value }] }));
  const heartStyle = useAnimatedStyle(() => ({ transform: [{ scale: heartPop.value }] }));

  useEffect(() => {
    if (!isFavorite) return;
    writeShared(heartPop, () =>
      withSequence(
        withSpring(1.4, { damping: 9, stiffness: 320 }),
        withSpring(1, { damping: 12 }),
      ),
    );
  }, [isFavorite, heartPop]);

  return (
    <Animated.View
      entering={FadeInDown.delay(Math.min(index, 8) * 55).duration(420)}
    >
      <Animated.View style={cardStyle}>
        <GlassCard rounded={20} style={{ width: compact ? 236 : '100%' }}>
          <Pressable
            onPress={onPress}
            onPressIn={() => {
              writeShared(pressScale, () => withSpring(0.97, { damping: 18, stiffness: 320 }));
            }}
            onPressOut={() => {
              writeShared(pressScale, () => withSpring(1, { damping: 14, stiffness: 260 }));
            }}
          >
            <View style={{ position: 'relative', width: '100%', height: imageHeight }}>
              <Image
                source={{ uri: item.thumbnail }}
                style={{
                  width: '100%',
                  height: imageHeight,
                  /* Show the whole frame — never crop/zoom the thumbnail. */
                  backgroundColor: '#0C0E12',
                }}
                resizeMode="contain"
              />
              {/* Subtle dark scrim for contrast */}
              <View
                style={{
                  position: 'absolute',
                  inset: 0,
                  backgroundColor: 'rgba(0, 0, 0, 0.24)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 22,
                    backgroundColor: 'rgba(18, 20, 26, 0.72)',
                    borderWidth: 1,
                    borderColor: 'rgba(239, 51, 64, 0.5)',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Play size={18} color="#F7E6C4" fill="#F7E6C4" strokeWidth={2} />
                </View>
              </View>

              {/* Style badge */}
              <View
                style={{
                  position: 'absolute',
                  top: 10,
                  right: 10,
                  paddingHorizontal: 9,
                  paddingVertical: 3,
                  borderRadius: 999,
                  backgroundColor: 'rgba(12, 14, 18, 0.72)',
                  borderWidth: 1,
                  borderColor: 'rgba(255, 255, 255, 0.14)',
                }}
              >
                <Text
                  numberOfLines={1}
                  className="font-vazir-medium"
                  style={{ color: accent, fontSize: 11 }}
                >
                  {item.style || 'ویدئو'}
                </Text>
              </View>

              {/* Favorite button */}
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  void Haptics.selectionAsync();
                  toggleFavoriteVideo(item);
                }}
                hitSlop={8}
                style={{
                  position: 'absolute',
                  top: 8,
                  left: 8,
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: 'rgba(12, 14, 18, 0.65)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Animated.View style={heartStyle}>
                  <Heart
                    size={16}
                    color={isFavorite ? '#ef3340' : '#FFFFFF'}
                    fill={isFavorite ? '#ef3340' : 'transparent'}
                    strokeWidth={1.8}
                  />
                </Animated.View>
              </Pressable>
            </View>

            <View style={{ padding: 12, alignItems: 'flex-end' }}>
              <Text
                numberOfLines={2}
                className="font-vazir-semibold"
                style={{
                  color: foreground,
                  fontSize: 14,
                  lineHeight: 22,
                  textAlign: 'right',
                }}
              >
                {item.title}
              </Text>
            </View>
          </Pressable>
        </GlassCard>
      </Animated.View>
    </Animated.View>
  );
}

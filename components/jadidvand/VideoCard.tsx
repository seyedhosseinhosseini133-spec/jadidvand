import * as Haptics from 'expo-haptics';
import { Heart, Play } from 'lucide-react-native';
import { Image, Pressable, Text, View } from 'react-native';
import { useThemeColor } from 'heroui-native';
import { useUniwind } from 'uniwind';

import { GlassCard } from '@/components/jadidvand/GlassCard';
import type { VideoItem } from '@/lib/jadidvandTypes';
import { useUserStore } from '@/lib/userStore';

interface VideoCardProps {
  item: VideoItem;
  onPress: () => void;
  compact?: boolean;
}

export function VideoCard({ item, onPress, compact = false }: VideoCardProps) {
  const { theme } = useUniwind();
  const isDark = theme === 'dark';
  const [accent, foreground] = useThemeColor(['accent', 'foreground']);

  const isFavorite = useUserStore((s) => s.favoriteVideos.some((v) => v.id === item.id));
  const toggleFavoriteVideo = useUserStore((s) => s.toggleFavoriteVideo);

  const imageHeight = compact ? 132 : 168;

  return (
    <GlassCard rounded={20} style={{ width: compact ? 236 : '100%' }}>
      <Pressable onPress={onPress}>
        <View style={{ position: 'relative', width: '100%', height: imageHeight }}>
          <Image
            source={{ uri: item.thumbnail }}
            style={{
              width: '100%',
              height: imageHeight,
              backgroundColor: isDark ? '#181A20' : '#E8E4DC',
            }}
            resizeMode="cover"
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
                borderColor: 'rgba(212, 175, 106, 0.5)',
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
            <Heart
              size={16}
              color={isFavorite ? '#E55353' : '#FFFFFF'}
              fill={isFavorite ? '#E55353' : 'transparent'}
              strokeWidth={1.8}
            />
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
  );
}

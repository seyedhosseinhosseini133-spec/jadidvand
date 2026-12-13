import * as Haptics from 'expo-haptics';
import { Heart, Pause, Play, Volume2 } from 'lucide-react-native';
import { ActivityIndicator, Image, Pressable, Text, View } from 'react-native';
import { useThemeColor } from 'heroui-native';
import { useUniwind } from 'uniwind';

import { GlassCard } from '@/components/jadidvand/GlassCard';
import type { AudioItem } from '@/lib/jadidvandTypes';
import { usePlayerStore } from '@/lib/playerStore';
import { useUserStore } from '@/lib/userStore';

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

  const handlePlay = () => {
    void Haptics.selectionAsync();
    void playTrack(item, queue);
  };

  const handleToggleFav = () => {
    void Haptics.selectionAsync();
    toggleFavoriteAudio(item);
  };

  return (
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
                backgroundColor: isDark ? 'rgba(212, 175, 106, 0.14)' : 'rgba(154, 116, 50, 0.12)',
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
              <ActivityIndicator size="small" color={isCurrent ? '#121214' : accent} />
            ) : isCurrentPlaying ? (
              <Pause size={18} color="#121214" fill="#121214" strokeWidth={2} />
            ) : (
              <Play
                size={18}
                color={isCurrent ? '#121214' : foreground}
                fill={isCurrent ? '#121214' : foreground}
                strokeWidth={2}
              />
            )}
          </Pressable>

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
            <Heart
              size={18}
              color={isFavorite ? '#E55353' : muted}
              fill={isFavorite ? '#E55353' : 'transparent'}
              strokeWidth={1.8}
            />
          </Pressable>
        </View>
      </Pressable>
    </GlassCard>
  );
}

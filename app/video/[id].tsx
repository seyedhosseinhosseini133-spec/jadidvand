import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { ArrowRight, Download, Heart, Share2 } from 'lucide-react-native';
import { useEffect } from 'react';
import { Linking, Pressable, ScrollView, Share, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Skeleton, useThemeColor } from 'heroui-native';
import { useUniwind } from 'uniwind';

import { GlassCard } from '@/components/jadidvand/GlassCard';
import { ErrorStateView } from '@/components/jadidvand/StateViews';
import { fetchVideoDetail } from '@/lib/jadidvandApi';
import { goBackOrReplace } from '@/lib/navigation';
import { usePlayerStore } from '@/lib/playerStore';
import { useUserStore } from '@/lib/userStore';

function VideoPlayerBox({ videoUrl }: { videoUrl: string }) {
  const player = useVideoPlayer(videoUrl, (p) => {
    p.loop = false;
    p.play();
  });

  // Pause background audio when video starts
  useEffect(() => {
    const { isPlaying, togglePlayPause } = usePlayerStore.getState();
    if (isPlaying) {
      togglePlayPause();
    }
  }, []);

  return (
    <View
      style={{
        width: '100%',
        aspectRatio: 16 / 9,
        borderRadius: 22,
        overflow: 'hidden',
        backgroundColor: '#000000',
      }}
    >
      <VideoView
        player={player}
        style={{ width: '100%', height: '100%' }}
        nativeControls
        allowsPictureInPicture
        contentFit="contain"
      />
    </View>
  );
}

export default function VideoDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const videoId = Number(id);
  const insets = useSafeAreaInsets();
  const { theme } = useUniwind();
  const isDark = theme === 'dark';
  const [background, foreground, muted, accent] = useThemeColor([
    'background',
    'foreground',
    'muted',
    'accent',
  ]);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['video-detail', videoId],
    queryFn: () => fetchVideoDetail(videoId),
    enabled: Number.isFinite(videoId) && videoId > 0,
  });

  const isFavorite = useUserStore((s) => s.favoriteVideos.some((v) => v.id === videoId));
  const toggleFavoriteVideo = useUserStore((s) => s.toggleFavoriteVideo);

  return (
    <View style={{ flex: 1, backgroundColor: background }}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingHorizontal: 16,
          paddingBottom: Math.max(insets.bottom, 24),
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Bar */}
        <View
          style={{
            flexDirection: 'row-reverse',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 16,
          }}
        >
          <Pressable
            onPress={() => goBackOrReplace('/(tabs)/videos')}
            hitSlop={10}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ArrowRight size={20} color={foreground} strokeWidth={2} />
          </Pressable>

          <Text className="font-vazir-semibold" style={{ color: foreground, fontSize: 15 }}>
            پخش ویدئو
          </Text>

          <Pressable
            onPress={() => {
              if (!data) return;
              void Haptics.selectionAsync();
              toggleFavoriteVideo({
                id: data.id,
                title: data.title,
                style: data.style,
                thumbnail: data.thumbnail,
                pageUrl: data.pageUrl,
              });
            }}
            hitSlop={10}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Heart
              size={18}
              color={isFavorite ? '#E55353' : foreground}
              fill={isFavorite ? '#E55353' : 'transparent'}
              strokeWidth={1.9}
            />
          </Pressable>
        </View>

        {isLoading ? (
          <View style={{ gap: 14 }}>
            <Skeleton className="h-56 w-full rounded-3xl" />
            <Skeleton className="h-6 w-3/4 self-end rounded-xl" />
            <Skeleton className="h-4 w-1/3 self-end rounded-xl" />
          </View>
        ) : isError || !data ? (
          <ErrorStateView
            message={error instanceof Error ? error.message : undefined}
            onRetry={() => void refetch()}
          />
        ) : (
          <View style={{ gap: 16 }}>
            {data.videoUrl ? (
              <VideoPlayerBox videoUrl={data.videoUrl} />
            ) : (
              <GlassCard rounded={22} contentClassName="p-6 items-center">
                <Text className="font-vazir-medium" style={{ color: muted, fontSize: 14 }}>
                  لینک پخش مستقیم برای این ویدئو یافت نشد.
                </Text>
              </GlassCard>
            )}

            <GlassCard rounded={22} elevated contentClassName="p-4">
              <Text
                className="font-vazir-bold"
                style={{
                  color: foreground,
                  fontSize: 17,
                  lineHeight: 28,
                  textAlign: 'right',
                }}
              >
                {data.title}
              </Text>

              <View
                style={{
                  flexDirection: 'row-reverse',
                  alignItems: 'center',
                  gap: 8,
                  marginTop: 10,
                }}
              >
                <View
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 999,
                    backgroundColor: isDark
                      ? 'rgba(212, 175, 106, 0.16)'
                      : 'rgba(154, 116, 50, 0.12)',
                  }}
                >
                  <Text className="font-vazir-medium" style={{ color: accent, fontSize: 12 }}>
                    {data.style || 'ویدئو'}
                  </Text>
                </View>
              </View>

              <View
                style={{
                  flexDirection: 'row-reverse',
                  gap: 10,
                  marginTop: 16,
                }}
              >
                {data.videoUrl ? (
                  <Button
                    className="flex-1"
                    onPress={() => {
                      void Haptics.selectionAsync();
                      void Linking.openURL(data.videoUrl!);
                    }}
                  >
                    <Download size={16} color="#121214" strokeWidth={2} />
                    <Button.Label className="font-vazir-semibold">دریافت فایل</Button.Label>
                  </Button>
                ) : null}

                <Button
                  variant="secondary"
                  className="flex-1"
                  onPress={() => {
                    void Haptics.selectionAsync();
                    void Share.share({
                      message: `${data.title}\n${data.pageUrl}`,
                    });
                  }}
                >
                  <Share2 size={16} color={foreground} strokeWidth={2} />
                  <Button.Label className="font-vazir-medium">اشتراک‌گذاری</Button.Label>
                </Button>
              </View>
            </GlassCard>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

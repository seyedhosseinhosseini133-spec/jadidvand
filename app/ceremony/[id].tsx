import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowRight, Calendar, Play, Share2 } from 'lucide-react-native';
import { useState } from 'react';
import { Image, Pressable, ScrollView, Share, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, useThemeColor } from 'heroui-native';
import { useUniwind } from 'uniwind';

import { AudioRow } from '@/components/jadidvand/AudioRow';
import { GlassCard } from '@/components/jadidvand/GlassCard';
import { PageEnter } from '@/components/jadidvand/PageEnter';
import {
  EmptyStateView,
  ErrorStateView,
  LoadingSkeletonList,
  PosterModal,
} from '@/components/jadidvand/StateViews';
import { VideoCard } from '@/components/jadidvand/VideoCard';
import { fetchCeremonyDetail } from '@/lib/jadidvandApi';
import { toPersianDigits } from '@/lib/jadidvandTypes';
import { goBackOrReplace } from '@/lib/navigation';
import { usePlayerStore } from '@/lib/playerStore';

export default function CeremonyDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const ceremonyId = Number(id);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useUniwind();
  const isDark = theme === 'dark';
  const [background, foreground, muted] = useThemeColor(['background', 'foreground', 'muted']);

  const playTrack = usePlayerStore((s) => s.playTrack);
  const [posterOpen, setPosterOpen] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['ceremony-detail', ceremonyId],
    queryFn: () => fetchCeremonyDetail(ceremonyId),
    enabled: Number.isFinite(ceremonyId) && ceremonyId > 0,
  });

  return (
    <PageEnter style={{ backgroundColor: background }}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingHorizontal: 16,
          paddingBottom: Math.max(insets.bottom, 28),
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Bar */}
        <View
          style={{
            flexDirection: 'row-reverse',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 14,
          }}
        >
          <Pressable
            onPress={() => goBackOrReplace('/(tabs)/ceremonies')}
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
            جزئیات مراسم
          </Text>

          <Pressable
            onPress={() => {
              if (!data) return;
              void Haptics.selectionAsync();
              void Share.share({
                message: `${data.title}\n${data.pageUrl}`,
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
            <Share2 size={18} color={foreground} strokeWidth={1.9} />
          </Pressable>
        </View>

        {isLoading ? (
          <LoadingSkeletonList count={5} />
        ) : isError || !data ? (
          <ErrorStateView
            message={error instanceof Error ? error.message : undefined}
            onRetry={() => void refetch()}
          />
        ) : (
          <>
            {/* Poster & Header Card */}
            <GlassCard rounded={24} elevated>
              <Pressable onPress={() => setPosterOpen(true)}>
                <Image
                  source={{ uri: data.poster }}
                  style={{
                    width: '100%',
                    height: 230,
                    backgroundColor: isDark ? '#181A20' : '#E8E4DC',
                  }}
                  resizeMode="cover"
                />
              </Pressable>
              <View style={{ padding: 16 }}>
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

                {data.date ? (
                  <View
                    style={{
                      flexDirection: 'row-reverse',
                      alignItems: 'center',
                      gap: 6,
                      marginTop: 8,
                    }}
                  >
                    <Calendar size={14} color={muted} strokeWidth={1.8} />
                    <Text className="font-vazir" style={{ color: muted, fontSize: 12 }}>
                      {data.date}
                    </Text>
                  </View>
                ) : null}

                {data.audios.length > 0 ? (
                  <Button
                    className="mt-4"
                    onPress={() => {
                      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                      void playTrack(data.audios[0], data.audios);
                      router.push('/player');
                    }}
                  >
                    <Play size={16} color="#121214" fill="#121214" strokeWidth={2} />
                    <Button.Label className="font-vazir-semibold">
                      پخش همه صوت‌های مراسم ({toPersianDigits(data.audios.length)})
                    </Button.Label>
                  </Button>
                ) : null}
              </View>
            </GlassCard>

            {/* Ceremony Audios */}
            {data.audios.length > 0 ? (
              <View style={{ marginTop: 22 }}>
                <Text
                  className="font-vazir-bold"
                  style={{
                    color: foreground,
                    fontSize: 16,
                    textAlign: 'right',
                    marginBottom: 12,
                  }}
                >
                  صوت‌های این مراسم
                </Text>
                {data.audios.map((audio) => (
                  <AudioRow
                    key={audio.id}
                    item={audio}
                    queue={data.audios}
                    onOpenPlayer={() => router.push('/player')}
                  />
                ))}
              </View>
            ) : null}

            {/* Ceremony Videos */}
            {data.videos.length > 0 ? (
              <View style={{ marginTop: 22, gap: 12 }}>
                <Text
                  className="font-vazir-bold"
                  style={{
                    color: foreground,
                    fontSize: 16,
                    textAlign: 'right',
                  }}
                >
                  ویدئوهای این مراسم
                </Text>
                {data.videos.map((video) => (
                  <VideoCard
                    key={video.id}
                    item={video}
                    onPress={() =>
                      router.push({
                        pathname: '/video/[id]',
                        params: { id: String(video.id) },
                      })
                    }
                  />
                ))}
              </View>
            ) : null}

            {data.audios.length === 0 && data.videos.length === 0 ? (
              <View style={{ marginTop: 20 }}>
                <EmptyStateView title="هنوز فایل صوتی یا تصویری برای این مراسم منتشر نشده است." />
              </View>
            ) : null}

            <PosterModal
              visible={posterOpen}
              image={data.poster}
              title={data.title}
              onClose={() => setPosterOpen(false)}
            />
          </>
        )}
      </ScrollView>
    </PageEnter>
  );
}

import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import {
  CalendarDays,
  ChevronLeft,
  Headphones,
  PlaySquare,
  Search,
  Sparkles,
  Users,
} from 'lucide-react-native';
import { useState } from 'react';
import { Image, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeColor } from 'heroui-native';
import { useUniwind } from 'uniwind';

import { AudioRow } from '@/components/jadidvand/AudioRow';
import { GlassCard } from '@/components/jadidvand/GlassCard';
import { PageEnter } from '@/components/jadidvand/PageEnter';
import {
  ErrorStateView,
  LoadingSkeletonList,
  PosterModal,
} from '@/components/jadidvand/StateViews';
import { VideoCard } from '@/components/jadidvand/VideoCard';
import { fetchHome } from '@/lib/jadidvandApi';
import { usePlayerStore } from '@/lib/playerStore';

function SectionHeader({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const [foreground, accent] = useThemeColor(['foreground', 'accent']);

  return (
    <View
      style={{
        flexDirection: 'row-reverse',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 26,
        marginBottom: 12,
      }}
    >
      <Text
        className="font-vazir-bold"
        style={{ color: foreground, fontSize: 17, textAlign: 'right' }}
      >
        {title}
      </Text>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          hitSlop={8}
          style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 2 }}
        >
          <Text className="font-vazir-medium" style={{ color: accent, fontSize: 13 }}>
            {actionLabel}
          </Text>
          <ChevronLeft size={16} color={accent} strokeWidth={2} />
        </Pressable>
      ) : null}
    </View>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useUniwind();
  const isDark = theme === 'dark';
  const [background, foreground, muted, accent] = useThemeColor([
    'background',
    'foreground',
    'muted',
    'accent',
  ]);

  const hasMiniPlayer = usePlayerStore((s) => Boolean(s.currentTrack));

  const [selectedPoster, setSelectedPoster] = useState<{ image: string; title: string } | null>(
    null,
  );

  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['home'],
    queryFn: fetchHome,
  });

  const bottomPadding = Math.max(insets.bottom, 16) + (hasMiniPlayer ? 168 : 104);

  return (
    <PageEnter style={{ backgroundColor: background }}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 14,
          paddingHorizontal: 16,
          paddingBottom: bottomPadding,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
            tintColor={accent}
          />
        }
      >
        {/* Brand Header — calligraphy logo centered at the top */}
        <View style={{ alignItems: 'center', marginBottom: 16 }}>
          <Image
            source={require('@/assets/logo-ribbon.png')}
            style={{ width: 158, height: 58 }}
            resizeMode="contain"
            accessibilityLabel="کربلایی محمدرضا جدیدوند"
          />
        </View>

        {/* Quick Search Bar */}
        <GlassCard rounded={18} elevated>
          <Pressable
            onPress={() => router.push('/search')}
            style={{
              flexDirection: 'row-reverse',
              alignItems: 'center',
              paddingHorizontal: 14,
              paddingVertical: 13,
              gap: 10,
            }}
          >
            <Search size={18} color={accent} strokeWidth={2} />
            <Text
              className="font-vazir"
              style={{ color: muted, fontSize: 13, flex: 1, textAlign: 'right' }}
            >
              جست‌وجوی مداحی، متن روضه، ویدئو یا مناسبت...
            </Text>
          </Pressable>
        </GlassCard>

        {/* Quick Archive Access */}
        <View
          style={{
            flexDirection: 'row-reverse',
            gap: 10,
            marginTop: 14,
          }}
        >
          {[
            { label: 'آرشیو صوت', icon: Headphones, route: '/(tabs)/audios' as const },
            { label: 'آرشیو ویدئو', icon: PlaySquare, route: '/(tabs)/videos' as const },
            { label: 'مراسمات', icon: CalendarDays, route: '/(tabs)/ceremonies' as const },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <GlassCard key={item.label} rounded={18} style={{ flex: 1 }}>
                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    router.push(item.route);
                  }}
                  style={{
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingVertical: 13,
                    paddingHorizontal: 6,
                    gap: 6,
                  }}
                >
                  <Icon size={20} color={accent} strokeWidth={1.85} />
                  <Text
                    numberOfLines={1}
                    className="font-vazir-medium"
                    style={{ color: foreground, fontSize: 12 }}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              </GlassCard>
            );
          })}
        </View>

        {/* Master app — all 18 maddahs aggregated from 6 sites */}
        <GlassCard rounded={18} elevated style={{ marginTop: 10 }}>
          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              router.push('/maddahan');
            }}
            style={{
              flexDirection: 'row-reverse',
              alignItems: 'center',
              paddingHorizontal: 14,
              paddingVertical: 12,
              gap: 10,
            }}
          >
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: 'rgba(239,51,64,0.16)',
                borderWidth: 1,
                borderColor: 'rgba(239,51,64,0.4)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Users size={19} color={accent} strokeWidth={2} />
            </View>
            <View style={{ flex: 1, alignItems: 'flex-end' }}>
              <Text
                className="font-vazir-semibold"
                style={{ color: foreground, fontSize: 13, textAlign: 'right' }}
              >
                مداحین
              </Text>
              <Text
                className="font-vazir"
                style={{ color: muted, fontSize: 11, textAlign: 'right', marginTop: 2 }}
              >
                ۱۸ مداح · صوت، ویدیو و پوستر از ۶ سایت، همه قابل دانلود
              </Text>
            </View>
            <ChevronLeft size={18} color={accent} strokeWidth={2} />
          </Pressable>
        </GlassCard>

        {isLoading ? (
          <View style={{ marginTop: 22 }}>
            <LoadingSkeletonList count={5} />
          </View>
        ) : isError || !data ? (
          <View style={{ marginTop: 22 }}>
            <ErrorStateView
              message={error instanceof Error ? error.message : undefined}
              onRetry={() => void refetch()}
            />
          </View>
        ) : (
          <>
            {/* Featured Collections / Banners Slider */}
            {data.featuredBanners.length > 0 ? (
              <>
                <SectionHeader
                  title="مجموعه‌های منتخب"
                  actionLabel="همه مراسمات"
                  onAction={() => router.push('/(tabs)/ceremonies')}
                />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 12, paddingVertical: 2 }}
                >
                  {data.featuredBanners.map((banner) => (
                    <GlassCard key={banner.id} rounded={22} elevated style={{ width: 288 }}>
                      <Pressable
                        onPress={() =>
                          router.push({
                            pathname: '/ceremony/[id]',
                            params: { id: String(banner.id) },
                          })
                        }
                      >
                        <View style={{ position: 'relative', width: 288, height: 158 }}>
                          <Image
                            source={{ uri: banner.image }}
                            style={{
                              width: 288,
                              height: 158,
                              backgroundColor: isDark ? '#181A20' : '#E8E4DC',
                            }}
                            resizeMode="cover"
                          />
                          <View
                            style={{
                              position: 'absolute',
                              inset: 0,
                              backgroundColor: 'rgba(8, 10, 14, 0.34)',
                              justifyContent: 'flex-end',
                              padding: 14,
                            }}
                          >
                            <View
                              style={{
                                flexDirection: 'row-reverse',
                                alignItems: 'center',
                                gap: 5,
                                marginBottom: 4,
                              }}
                            >
                              <Sparkles size={13} color="#D4AF6A" strokeWidth={2} />
                              <Text
                                className="font-vazir-medium"
                                style={{ color: '#F3DEB4', fontSize: 11 }}
                              >
                                ویژه پایگاه جدیدوند
                              </Text>
                            </View>
                            <Text
                              numberOfLines={2}
                              className="font-vazir-bold"
                              style={{
                                color: '#FFFFFF',
                                fontSize: 14,
                                lineHeight: 22,
                                textAlign: 'right',
                              }}
                            >
                              {banner.title}
                            </Text>
                          </View>
                        </View>
                      </Pressable>
                    </GlassCard>
                  ))}
                </ScrollView>
              </>
            ) : null}

            {/* Latest Audios */}
            {data.latestAudios.length > 0 ? (
              <>
                <SectionHeader
                  title="جدیدترین صوت‌ها"
                  actionLabel="آرشیو کامل"
                  onAction={() => router.push('/(tabs)/audios')}
                />
                {data.latestAudios.slice(0, 6).map((audio) => (
                  <AudioRow
                    key={audio.id}
                    item={audio}
                    queue={data.latestAudios}
                    onOpenPlayer={() => router.push('/player')}
                  />
                ))}
              </>
            ) : null}

            {/* Latest Videos */}
            {data.latestVideos.length > 0 ? (
              <>
                <SectionHeader
                  title="جدیدترین ویدئوها"
                  actionLabel="آرشیو کامل"
                  onAction={() => router.push('/(tabs)/videos')}
                />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 12, paddingVertical: 2 }}
                >
                  {data.latestVideos.map((video) => (
                    <VideoCard
                      key={video.id}
                      item={video}
                      compact
                      onPress={() =>
                        router.push({
                          pathname: '/video/[id]',
                          params: { id: String(video.id) },
                        })
                      }
                    />
                  ))}
                </ScrollView>
              </>
            ) : null}

            {/* Posters & Stories */}
            {data.posters.length > 0 ? (
              <>
                <SectionHeader title="پوسترها و آثار منتخب" />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 12, paddingVertical: 2 }}
                >
                  {data.posters.map((poster) => (
                    <GlassCard key={poster.image} rounded={20} style={{ width: 148 }}>
                      <Pressable onPress={() => setSelectedPoster(poster)} style={{ width: 148 }}>
                        <Image
                          source={{ uri: poster.image }}
                          style={{
                            width: 148,
                            height: 204,
                            backgroundColor: isDark ? '#181A20' : '#E8E4DC',
                          }}
                          resizeMode="cover"
                        />
                        <View style={{ padding: 9 }}>
                          <Text
                            numberOfLines={1}
                            className="font-vazir-medium"
                            style={{
                              color: foreground,
                              fontSize: 12,
                              textAlign: 'right',
                            }}
                          >
                            {poster.title}
                          </Text>
                        </View>
                      </Pressable>
                    </GlassCard>
                  ))}
                </ScrollView>
              </>
            ) : null}

            {/* Latest Ceremonies */}
            {data.latestCeremonies.length > 0 ? (
              <>
                <SectionHeader
                  title="جدیدترین مراسمات"
                  actionLabel="مشاهده همه"
                  onAction={() => router.push('/(tabs)/ceremonies')}
                />
                <View style={{ gap: 12 }}>
                  {data.latestCeremonies.map((ceremony) => (
                    <GlassCard key={ceremony.id} rounded={20}>
                      <Pressable
                        onPress={() =>
                          router.push({
                            pathname: '/ceremony/[id]',
                            params: { id: String(ceremony.id) },
                          })
                        }
                        style={{
                          flexDirection: 'row-reverse',
                          alignItems: 'center',
                          padding: 12,
                          gap: 12,
                        }}
                      >
                        <Image
                          source={{ uri: ceremony.poster }}
                          style={{
                            width: 72,
                            height: 72,
                            borderRadius: 16,
                            backgroundColor: isDark ? '#181A20' : '#E8E4DC',
                          }}
                          resizeMode="cover"
                        />
                        <View style={{ flex: 1, alignItems: 'flex-end' }}>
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
                            {ceremony.title}
                          </Text>
                          {ceremony.date ? (
                            <Text
                              className="font-vazir"
                              style={{ color: muted, fontSize: 12, marginTop: 4 }}
                            >
                              {ceremony.date}
                            </Text>
                          ) : null}
                        </View>
                        <ChevronLeft size={18} color={muted} strokeWidth={1.8} />
                      </Pressable>
                    </GlassCard>
                  ))}
                </View>
              </>
            ) : null}
          </>
        )}
      </ScrollView>

      <PosterModal
        visible={Boolean(selectedPoster)}
        image={selectedPoster?.image ?? null}
        title={selectedPoster?.title}
        onClose={() => setSelectedPoster(null)}
      />
    </PageEnter>
  );
}

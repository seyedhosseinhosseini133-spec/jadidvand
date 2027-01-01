import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
  Film,
  Filter,
  LayoutGrid,
  Play,
  Search,
  X,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
  FadeOut,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, useThemeColor } from 'heroui-native';
import { useUniwind } from 'uniwind';

import { GlassCard } from '@/components/jadidvand/GlassCard';
import { MaddahChipStrip } from '@/components/jadidvand/MaddahShowcase';
import { ReelPlayer } from '@/components/jadidvand/ReelPlayer';
import {
  EmptyStateView,
  ErrorStateView,
  LoadingSkeletonList,
} from '@/components/jadidvand/StateViews';
import { VideoCard } from '@/components/jadidvand/VideoCard';
import { fetchVideoDetail, fetchVideos } from '@/lib/jadidvandApi';
import { STYLE_FILTERS, toPersianDigits, type VideoItem } from '@/lib/jadidvandTypes';
import { usePlayerStore } from '@/lib/playerStore';

/* -------------------------------------------------------------------------- */
/* Reels feed                                                                  */
/* -------------------------------------------------------------------------- */

function ReelPlaceholder({ item, height }: { item: VideoItem; height: number }) {
  const { theme } = useUniwind();
  const isDark = theme === 'dark';

  return (
    <View style={{ width: '100%', height, backgroundColor: '#000000', overflow: 'hidden' }}>
      <Image
        source={{ uri: item.thumbnail }}
        style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
        resizeMode="cover"
      />
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(0,0,0,0.5)', 'transparent']}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 140 }}
      />
      <LinearGradient
        pointerEvents="none"
        colors={['transparent', 'rgba(0,0,0,0.82)']}
        style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 260 }}
      />

      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View
          style={{
            width: 70,
            height: 70,
            borderRadius: 35,
            backgroundColor: 'rgba(12, 14, 18, 0.55)',
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.22)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Play size={28} color="#FFFFFF" fill="#FFFFFF" strokeWidth={1.5} />
        </View>
      </View>

      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          right: 16,
          bottom: 150,
          maxWidth: '72%',
          alignItems: 'flex-end',
          gap: 6,
        }}
      >
        <Text
          numberOfLines={2}
          className="font-vazir-bold"
          style={{
            color: '#FFFFFF',
            fontSize: 16,
            lineHeight: 27,
            textAlign: 'right',
            textShadowColor: 'rgba(0,0,0,0.7)',
            textShadowRadius: 6,
          }}
        >
          {item.title}
        </Text>
        <Text
          className="font-vazir"
          style={{
            color: isDark ? 'rgba(255,255,255,0.72)' : 'rgba(255,255,255,0.78)',
            fontSize: 12,
            textAlign: 'right',
          }}
        >
          کربلایی محمدرضا جدیدوند
        </Text>
      </View>
    </View>
  );
}

interface ReelsFeedProps {
  items: VideoItem[];
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry: () => void;
  onOpenGrid: () => void;
  hasMiniPlayer: boolean;
  /** False while another screen covers the tab — reels must pause. */
  focused: boolean;
}

function ReelsFeed({
  items,
  isLoading,
  isError,
  errorMessage,
  onRetry,
  onOpenGrid,
  hasMiniPlayer,
  focused,
}: ReelsFeedProps) {
  const insets = useSafeAreaInsets();
  const { theme } = useUniwind();
  const isDark = theme === 'dark';
  const [foreground, muted, accent] = useThemeColor([
    'foreground',
    'muted',
    'accent',
  ]);

  const queryClient = useQueryClient();
  const [sceneHeight, setSceneHeight] = useState(0);
  const [active, setActive] = useState(0);

  const base = Math.max(insets.bottom, 10);
  /* Floating tab bar (~64px) + mini player (~74px) are skipped by the controls. */
  const bottomInset = base + 78 + (hasMiniPlayer ? 74 : 0);

  const handleLayout = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    if (Number.isFinite(h) && h > 0) setSceneHeight(h);
  };

  /* Warm up the next reel so the swipe feels instant. */
  useEffect(() => {
    const next = items[active + 1];
    if (!next) return;
    void queryClient.prefetchQuery({
      queryKey: ['video-detail', next.id],
      queryFn: () => fetchVideoDetail(next.id),
    });
  }, [active, items, queryClient]);

  const headerPillBg = 'rgba(10, 12, 16, 0.55)';
  const headerBorder = 'rgba(255,255,255,0.16)';

  return (
    <View style={{ flex: 1, backgroundColor: '#000000' }} onLayout={handleLayout}>
      {sceneHeight > 0 && items.length > 0 ? (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          pagingEnabled
          showsVerticalScrollIndicator={false}
          snapToInterval={sceneHeight}
          snapToAlignment="start"
          decelerationRate="fast"
          extraData={active}
          initialNumToRender={2}
          windowSize={3}
          maxToRenderPerBatch={2}
          removeClippedSubviews
          getItemLayout={(_, index) => ({
            length: sceneHeight,
            offset: sceneHeight * index,
            index,
          })}
          onScroll={(e) => {
            if (sceneHeight <= 0) return;
            const y = e.nativeEvent.contentOffset.y;
            const next = Math.round(y / sceneHeight);
            const clamped = Math.min(Math.max(next, 0), Math.max(items.length - 1, 0));
            setActive((prev) => (prev === clamped ? prev : clamped));
          }}
          scrollEventThrottle={32}
          onMomentumScrollEnd={(e) => {
            const next = Math.round(e.nativeEvent.contentOffset.y / sceneHeight);
            const clamped = Math.min(Math.max(next, 0), Math.max(items.length - 1, 0));
            setActive((prev) => (prev === clamped ? prev : clamped));
          }}
          renderItem={({ item, index }) => {
            if (Math.abs(index - active) > 1) {
              return <ReelPlaceholder item={item} height={sceneHeight} />;
            }
            return (
              <ReelPlayer
                item={item}
                active={index === active && focused}
                height={sceneHeight}
                bottomInset={bottomInset}
              />
            );
          }}
        />
      ) : (
        <View
          style={{
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 14,
            paddingHorizontal: 32,
          }}
        >
          {isLoading ? (
            <Animated.View entering={FadeIn.duration(300)} style={{ alignItems: 'center', gap: 12 }}>
              <ActivityIndicator size="large" color="#ff4654" />
              <Text className="font-vazir-medium" style={{ color: muted, fontSize: 13 }}>
                در حال بارگذاری ریلز...
              </Text>
            </Animated.View>
          ) : isError ? (
            <Animated.View entering={FadeInDown.duration(380)} style={{ alignItems: 'center', gap: 12 }}>
              <Text
                className="font-vazir-medium"
                style={{ color: foreground, fontSize: 14, textAlign: 'center' }}
              >
                {errorMessage ?? 'خطا در دریافت ویدئوها'}
              </Text>
              <Pressable
                onPress={onRetry}
                style={{
                  backgroundColor: 'rgba(239, 51, 64, 0.16)',
                  borderWidth: 1,
                  borderColor: 'rgba(239, 51, 64, 0.5)',
                  borderRadius: 999,
                  paddingHorizontal: 18,
                  paddingVertical: 9,
                }}
              >
                <Text className="font-vazir-semibold" style={{ color: '#ff4654', fontSize: 13 }}>
                  تلاش دوباره
                </Text>
              </Pressable>
            </Animated.View>
          ) : (
            <Animated.View entering={FadeInDown.duration(380)} style={{ alignItems: 'center', gap: 12 }}>
              <Text
                className="font-vazir-medium"
                style={{ color: foreground, fontSize: 14, textAlign: 'center' }}
              >
                ویدئویی برای نمایش وجود ندارد.
              </Text>
              <Pressable
                onPress={onOpenGrid}
                style={{
                  backgroundColor: isDark ? 'rgba(239,51,64,0.16)' : 'rgba(239,51,64,0.14)',
                  borderWidth: 1,
                  borderColor: accent,
                  borderRadius: 999,
                  paddingHorizontal: 18,
                  paddingVertical: 9,
                }}
              >
                <Text className="font-vazir-semibold" style={{ color: accent, fontSize: 13 }}>
                  نمایش به صورت لیست
                </Text>
              </Pressable>
            </Animated.View>
          )}
        </View>
      )}

      {/* Floating header */}
      <Animated.View
        entering={FadeInDown.duration(420)}
        style={{
          position: 'absolute',
          top: Math.max(insets.top, 12) + 4,
          left: 14,
          right: 14,
          zIndex: 30,
          flexDirection: 'row-reverse',
          alignItems: 'center',
          justifyContent: 'space-between',
          pointerEvents: 'box-none',
        }}
      >
        <View
          style={{
            flexDirection: 'row-reverse',
            alignItems: 'center',
            gap: 8,
            backgroundColor: headerPillBg,
            borderWidth: 1,
            borderColor: headerBorder,
            borderRadius: 999,
            paddingVertical: 8,
            paddingHorizontal: 14,
          }}
        >
          <View
            style={{
              width: 22,
              height: 22,
              borderRadius: 11,
              backgroundColor: 'rgba(239, 51, 64, 0.9)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Play size={12} color="#FFFFFF" fill="#FFFFFF" strokeWidth={2} />
          </View>
          <Text className="font-vazir-semibold" style={{ color: '#F2F1EE', fontSize: 13 }}>
            اکسپلور
          </Text>
          <Text className="font-vazir" style={{ color: 'rgba(255,255,255,0.6)', fontSize: 11 }}>
            {`ریلز ${toPersianDigits(items.length)}`}
          </Text>
        </View>

        <Pressable
          onPress={() => {
            void Haptics.selectionAsync();
            onOpenGrid();
          }}
          hitSlop={8}
          style={{
            width: 42,
            height: 42,
            borderRadius: 21,
            backgroundColor: headerPillBg,
            borderWidth: 1,
            borderColor: headerBorder,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <LayoutGrid size={18} color="#F2F1EE" strokeWidth={2} />
        </Pressable>
      </Animated.View>

      {/* Maddah chips — the 18 maddahs live inside the explore feed */}
      <View
        style={{
          position: 'absolute',
          top: Math.max(insets.top, 12) + 58,
          left: 14,
          right: 14,
          zIndex: 29,
          pointerEvents: 'box-none',
        }}
      >
        <MaddahChipStrip variant="overlay" />
      </View>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Screen                                                                      */
/* -------------------------------------------------------------------------- */

export default function VideosArchiveScreen() {
  const router = useRouter();
  const [isFocused, setIsFocused] = useState(true);
  /* Pause every reel while this tab is covered (home tab, detail screen, …)
     and rewind them, so returning always restarts from the beginning. */
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, []),
  );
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

  const [mode, setMode] = useState<'reels' | 'grid'>('reels');
  const [page, setPage] = useState(1);
  const [order, setOrder] = useState<'newest' | 'oldest'>('newest');
  const [styleFilter, setStyleFilter] = useState<string>('');
  const [occasion, setOccasion] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [occasionModalOpen, setOccasionModalOpen] = useState(false);

  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['videos', page, order, styleFilter, occasion],
    queryFn: () =>
      fetchVideos({
        page,
        pageSize: 50,
        order,
        style: styleFilter || undefined,
        occasion: occasion || undefined,
      }),
  });

  const occasions = data?.occasions ?? [];
  const activeOccasionLabel = occasions.find((o) => o.id === occasion)?.label ?? 'همه مناسبت‌ها';

  const displayedItems = useMemo(() => {
    const items = data?.items ?? [];
    const q = searchQuery.trim();
    if (!q) return items;
    return items.filter((item) => item.title.includes(q) || item.style.includes(q));
  }, [data?.items, searchQuery]);

  const pagination = data?.pagination;
  const bottomPadding = Math.max(insets.bottom, 16) + (hasMiniPlayer ? 168 : 104);

  const switchToReels = () => {
    void Haptics.selectionAsync();
    setMode('reels');
  };

  const switchToGrid = () => {
    void Haptics.selectionAsync();
    setMode('grid');
  };

  return (
    <View style={{ flex: 1, backgroundColor: background }}>
      {mode === 'reels' ? (
        <ReelsFeed
          items={data?.items ?? []}
          isLoading={isLoading}
          isError={isError}
          errorMessage={error instanceof Error ? error.message : undefined}
          onRetry={() => void refetch()}
          onOpenGrid={switchToGrid}
          hasMiniPlayer={hasMiniPlayer}
          focused={isFocused}
        />
      ) : (
        <Animated.View
          entering={FadeIn.duration(300)}
          exiting={FadeOut.duration(220)}
          style={{ flex: 1 }}
        >
          <FlatList
            data={isLoading || isError ? [] : displayedItems}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={{
              paddingTop: insets.top + 14,
              paddingHorizontal: 16,
              paddingBottom: bottomPadding,
              gap: 14,
            }}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={isRefetching}
                onRefresh={() => void refetch()}
                tintColor={accent}
              />
            }
            ListHeaderComponent={
              <View>
                <View
                  style={{
                    flexDirection: 'row-reverse',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 12,
                  }}
                >
                  <Text
                    className="font-vazir-bold"
                    style={{ color: foreground, fontSize: 21, textAlign: 'right' }}
                  >
                    اکسپلور
                  </Text>

                  <View
                    style={{
                      flexDirection: 'row-reverse',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <Pressable
                      onPress={switchToReels}
                      style={{
                        flexDirection: 'row-reverse',
                        alignItems: 'center',
                        gap: 5,
                        paddingVertical: 6,
                        paddingHorizontal: 11,
                        borderRadius: 999,
                        backgroundColor: isDark
                          ? 'rgba(239, 51, 64, 0.16)'
                          : 'rgba(239, 51, 64, 0.12)',
                        borderWidth: 1,
                        borderColor: 'rgba(239, 51, 64, 0.45)',
                      }}
                    >
                      <Film size={13} color="#ff4654" strokeWidth={2.1} />
                      <Text className="font-vazir-semibold" style={{ color: '#ff4654', fontSize: 11.5 }}>
                        ریلز
                      </Text>
                    </Pressable>
                    <Text className="font-vazir" style={{ color: muted, fontSize: 12 }}>
                      {toPersianDigits(displayedItems.length)} ویدئو
                    </Text>
                  </View>
                </View>

                {/* 18 maddahs live inside the explore tab */}
                <MaddahChipStrip style={{ marginBottom: 12 }} />

                <GlassCard rounded={18} elevated>
                  <View
                    style={{
                      flexDirection: 'row-reverse',
                      alignItems: 'center',
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      gap: 8,
                    }}
                  >
                    <Search size={18} color={accent} strokeWidth={2} />
                    <TextInput
                      value={searchQuery}
                      onChangeText={setSearchQuery}
                      placeholder="جست‌وجوی ویدئو..."
                      placeholderTextColor={muted}
                      className="font-vazir"
                      style={{
                        flex: 1,
                        color: foreground,
                        fontSize: 13,
                        textAlign: 'right',
                        paddingVertical: 4,
                      }}
                    />
                    {searchQuery.length > 0 ? (
                      <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
                        <X size={17} color={muted} strokeWidth={2} />
                      </Pressable>
                    ) : null}
                  </View>
                </GlassCard>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8, paddingTop: 12, paddingBottom: 4 }}
                >
                  {STYLE_FILTERS.map((s) => {
                    const active = styleFilter === s.key;
                    return (
                      <Pressable
                        key={s.key || 'all'}
                        onPress={() => {
                          void Haptics.selectionAsync();
                          setStyleFilter(s.key);
                          setPage(1);
                        }}
                        style={{
                          paddingHorizontal: 14,
                          paddingVertical: 7,
                          borderRadius: 999,
                          backgroundColor: active
                            ? accent
                            : isDark
                              ? 'rgba(255,255,255,0.07)'
                              : 'rgba(0,0,0,0.05)',
                          borderWidth: 1,
                          borderColor: active
                            ? accent
                            : isDark
                              ? 'rgba(255,255,255,0.1)'
                              : 'rgba(0,0,0,0.07)',
                        }}
                      >
                        <Text
                          numberOfLines={1}
                          className={active ? 'font-vazir-semibold' : 'font-vazir-medium'}
                          style={{ color: active ? '#121214' : foreground, fontSize: 12 }}
                        >
                          {s.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                <View
                  style={{
                    flexDirection: 'row-reverse',
                    alignItems: 'center',
                    gap: 8,
                    marginTop: 10,
                  }}
                >
                  <Pressable
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setOccasionModalOpen(true);
                    }}
                    style={{
                      flex: 1,
                      flexDirection: 'row-reverse',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      paddingVertical: 8,
                      paddingHorizontal: 10,
                      borderRadius: 14,
                      backgroundColor: occasion
                        ? isDark
                          ? 'rgba(239, 51, 64, 0.18)'
                          : 'rgba(239, 51, 64, 0.14)'
                        : isDark
                          ? 'rgba(255,255,255,0.06)'
                          : 'rgba(0,0,0,0.05)',
                      borderWidth: 1,
                      borderColor: occasion
                        ? accent
                        : isDark
                          ? 'rgba(255,255,255,0.09)'
                          : 'rgba(0,0,0,0.07)',
                    }}
                  >
                    <Filter size={14} color={occasion ? accent : muted} strokeWidth={2} />
                    <Text
                      numberOfLines={1}
                      className="font-vazir-medium"
                      style={{ color: occasion ? accent : foreground, fontSize: 12 }}
                    >
                      {activeOccasionLabel}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setOrder((prev) => (prev === 'newest' ? 'oldest' : 'newest'));
                      setPage(1);
                    }}
                    style={{
                      flexDirection: 'row-reverse',
                      alignItems: 'center',
                      gap: 5,
                      paddingVertical: 8,
                      paddingHorizontal: 14,
                      borderRadius: 14,
                      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)',
                      borderWidth: 1,
                      borderColor: isDark ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.07)',
                    }}
                  >
                    <ArrowDownUp size={14} color={accent} strokeWidth={2} />
                    <Text className="font-vazir-medium" style={{ color: foreground, fontSize: 12 }}>
                      {order === 'newest' ? 'جدیدترین' : 'قدیمی‌ترین'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            }
            renderItem={({ item, index }) => (
              <VideoCard
                item={item}
                index={index}
                onPress={() =>
                  router.push({
                    pathname: '/video/[id]',
                    params: { id: String(item.id) },
                  })
                }
              />
            )}
            ListEmptyComponent={
              isLoading ? (
                <LoadingSkeletonList count={4} />
              ) : isError ? (
                <ErrorStateView
                  message={error instanceof Error ? error.message : undefined}
                  onRetry={() => void refetch()}
                />
              ) : (
                <EmptyStateView
                  title="هیچ ویدئویی با این فیلتر یافت نشد."
                  actionLabel="پاک کردن فیلترها"
                  onAction={() => {
                    setStyleFilter('');
                    setOccasion('');
                    setSearchQuery('');
                    setPage(1);
                  }}
                />
              )
            }
            ListFooterComponent={
              pagination && pagination.totalPages > 1 ? (
                <GlassCard rounded={18}>
                  <View
                    style={{
                      flexDirection: 'row-reverse',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: 10,
                    }}
                  >
                    <Button
                      size="sm"
                      variant="secondary"
                      isDisabled={!pagination.hasPrev}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setPage((p) => Math.max(1, p - 1));
                      }}
                    >
                      <ChevronRight size={15} color={foreground} />
                      <Button.Label className="font-vazir-medium">قبلی</Button.Label>
                    </Button>

                    <Text className="font-vazir-medium" style={{ color: foreground, fontSize: 13 }}>
                      صفحه {toPersianDigits(pagination.currentPage)} از{' '}
                      {toPersianDigits(pagination.totalPages)}
                    </Text>

                    <Button
                      size="sm"
                      variant="secondary"
                      isDisabled={!pagination.hasNext}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setPage((p) => p + 1);
                      }}
                    >
                      <Button.Label className="font-vazir-medium">بعدی</Button.Label>
                      <ChevronLeft size={15} color={foreground} />
                    </Button>
                  </View>
                </GlassCard>
              ) : undefined
            }
          />
        </Animated.View>
      )}

      <Modal
        visible={occasionModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setOccasionModalOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.65)',
            justifyContent: 'flex-end',
          }}
        >
          <Animated.View
            entering={FadeInUp.duration(320)}
            exiting={FadeOut.duration(220)}
            style={{
              backgroundColor: isDark ? '#14161B' : '#FAF8F4',
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              maxHeight: '72%',
              paddingTop: 18,
              paddingHorizontal: 18,
              paddingBottom: Math.max(insets.bottom, 20),
            }}
          >
            <View
              style={{
                flexDirection: 'row-reverse',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 14,
              }}
            >
              <Text className="font-vazir-bold" style={{ color: foreground, fontSize: 16 }}>
                انتخاب مناسبت
              </Text>
              <Pressable onPress={() => setOccasionModalOpen(false)} hitSlop={10}>
                <X size={20} color={muted} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Pressable
                onPress={() => {
                  void Haptics.selectionAsync();
                  setOccasion('');
                  setPage(1);
                  setOccasionModalOpen(false);
                }}
                style={{ paddingVertical: 13, paddingHorizontal: 12, borderRadius: 14 }}
              >
                <Text
                  className="font-vazir-medium"
                  style={{
                    color: occasion === '' ? accent : foreground,
                    fontSize: 14,
                    textAlign: 'right',
                  }}
                >
                  همه مناسبت‌ها
                </Text>
              </Pressable>
              {occasions.map((occ) => (
                <Pressable
                  key={occ.id}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setOccasion(occ.id);
                    setPage(1);
                    setOccasionModalOpen(false);
                  }}
                  style={{ paddingVertical: 13, paddingHorizontal: 12, borderRadius: 14 }}
                >
                  <Text
                    className="font-vazir-medium"
                    style={{
                      color: occasion === occ.id ? accent : foreground,
                      fontSize: 14,
                      textAlign: 'right',
                    }}
                  >
                    {occ.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}

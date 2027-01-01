import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Calendar, ChevronLeft, ChevronRight, Sparkles, Users } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, useThemeColor } from 'heroui-native';
import { useUniwind } from 'uniwind';

import { GlassCard } from '@/components/jadidvand/GlassCard';
import { MaddahGrid } from '@/components/jadidvand/MaddahShowcase';
import { PageEnter } from '@/components/jadidvand/PageEnter';
import {
  EmptyStateView,
  ErrorStateView,
  LoadingSkeletonList,
} from '@/components/jadidvand/StateViews';
import { fetchCeremonies } from '@/lib/jadidvandApi';
import { CEREMONY_PAGE_SIZES, toPersianDigits, type CeremonyItem } from '@/lib/jadidvandTypes';
import { usePlayerStore } from '@/lib/playerStore';

/* -------------------------------------------------------------------------- */
/* Visual animations                                                           */
/* -------------------------------------------------------------------------- */

/** Soft light sweep that glides across the poster — keeps the card alive. */
function PosterSheen() {
  const progress = useSharedValue(-1.3);

  useEffect(() => {
    progress.value = withRepeat(
      withTiming(1.5, { duration: 2800, easing: Easing.linear }),
      -1,
      false,
    );
  }, [progress]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.value * 340 }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          top: 0,
          bottom: 0,
          width: 110,
          overflow: 'hidden',
        },
        animatedStyle,
      ]}
    >
      <LinearGradient
        colors={['transparent', 'rgba(255,255,255,0.16)', 'transparent']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{ flex: 1 }}
      />
    </Animated.View>
  );
}

/** Small pulsing accent dot next to the call-to-action. */
function PulseDot() {
  const scale = useSharedValue(1);

  useEffect(() => {
    scale.value = withRepeat(
      withTiming(1.5, { duration: 900, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
  }, [scale]);

  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View style={[{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#ff4654' }, animatedStyle]} />
  );
}

/* -------------------------------------------------------------------------- */
/* Ceremony card                                                               */
/* -------------------------------------------------------------------------- */

function CeremonyCard({
  item,
  index,
  isDark,
  onOpen,
}: {
  item: CeremonyItem;
  index: number;
  isDark: boolean;
  onOpen: () => void;
}) {
  const [foreground, muted, accent] = useThemeColor(['foreground', 'muted', 'accent']);
  const stagger = Math.min(index, 8) * 70;

  return (
    <Animated.View
      entering={FadeInDown.delay(stagger)
        .duration(520)
        .springify()
        .damping(15)}
    >
      <GlassCard rounded={22} elevated>
        <Pressable
          onPress={onOpen}
          style={({ pressed }) => ({
            transform: [{ scale: pressed ? 0.982 : 1 }],
            opacity: pressed ? 0.92 : 1,
          })}
        >
          <View>
            <Animated.Image
              entering={ZoomIn.delay(stagger + 120)
                .duration(650)
                .springify()
                .damping(16)}
              source={{ uri: item.poster }}
              style={{
                width: '100%',
                height: 196,
                backgroundColor: isDark ? '#181A20' : '#E8E4DC',
              }}
              resizeMode="cover"
            />
            <PosterSheen />
            <View
              style={{
                position: 'absolute',
                top: 10,
                right: 10,
                flexDirection: 'row-reverse',
                alignItems: 'center',
                gap: 6,
                backgroundColor: 'rgba(10,12,16,0.62)',
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.18)',
                borderRadius: 999,
                paddingVertical: 5,
                paddingHorizontal: 10,
              }}
            >
              <Sparkles size={12} color="#ff4654" strokeWidth={2} />
              <Text className="font-vazir-medium" style={{ color: '#F2F1EE', fontSize: 10.5 }}>
                مراسم جدیدوند
              </Text>
            </View>
          </View>

          <View style={{ padding: 14 }}>
            <Text
              numberOfLines={2}
              className="font-vazir-bold"
              style={{
                color: foreground,
                fontSize: 15,
                lineHeight: 24,
                textAlign: 'right',
              }}
            >
              {item.title}
            </Text>

            <View
              style={{
                flexDirection: 'row-reverse',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginTop: 12,
              }}
            >
              <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6 }}>
                <Calendar size={14} color={muted} strokeWidth={1.8} />
                <Text className="font-vazir" style={{ color: muted, fontSize: 12 }}>
                  {item.date || 'مراسم پایگاه جدیدوند'}
                </Text>
              </View>

              <Animated.View
                entering={FadeIn.delay(stagger + 260)}
                style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6 }}
              >
                <PulseDot />
                <Text className="font-vazir-semibold" style={{ color: accent, fontSize: 13 }}>
                  مشاهده جزئیات
                </Text>
                <ChevronLeft size={16} color={accent} strokeWidth={2} />
              </Animated.View>
            </View>
          </View>
        </Pressable>
      </GlassCard>
    </Animated.View>
  );
}

/* -------------------------------------------------------------------------- */
/* Screen                                                                      */
/* -------------------------------------------------------------------------- */

type Segment = 'ceremonies' | 'maddahs';

export default function CeremoniesArchiveScreen() {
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
  const [segment, setSegment] = useState<Segment>('ceremonies');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);

  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['ceremonies', page, pageSize],
    queryFn: () => fetchCeremonies({ page, pageSize }),
  });

  const items = data?.items ?? [];
  const pagination = data?.pagination;
  const bottomPadding = Math.max(insets.bottom, 16) + (hasMiniPlayer ? 168 : 104);

  const switchSegment = (next: Segment) => {
    if (next === segment) return;
    void Haptics.selectionAsync();
    setSegment(next);
  };

  const header = (
    <View style={{ marginBottom: 4 }}>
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
          مراسمات
        </Text>

        {segment === 'ceremonies' ? (
          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              const idx = CEREMONY_PAGE_SIZES.findIndex((s) => s === pageSize);
              const next = CEREMONY_PAGE_SIZES[(idx + 1) % CEREMONY_PAGE_SIZES.length];
              setPageSize(next);
              setPage(1);
            }}
            style={{
              paddingVertical: 6,
              paddingHorizontal: 12,
              borderRadius: 12,
              backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.05)',
            }}
          >
            <Text className="font-vazir-medium" style={{ color: muted, fontSize: 12 }}>
              نمایش {toPersianDigits(pageSize)} مراسم
            </Text>
          </Pressable>
        ) : null}
      </View>

      {/* Segment switch: ceremonies / maddahs */}
      <View
        style={{
          flexDirection: 'row-reverse',
          gap: 8,
          marginBottom: 14,
        }}
      >
        {(
          [
            { key: 'ceremonies' as Segment, label: 'مراسم‌ها', icon: Calendar },
            { key: 'maddahs' as Segment, label: 'مداحین', icon: Users },
          ]
        ).map((s) => {
          const Icon = s.icon;
          const active = segment === s.key;
          return (
            <Pressable
              key={s.key}
              onPress={() => switchSegment(s.key)}
              style={({ pressed }) => ({
                flexDirection: 'row-reverse',
                alignItems: 'center',
                gap: 6,
                paddingVertical: 8,
                paddingHorizontal: 16,
                borderRadius: 999,
                backgroundColor: active
                  ? isDark
                    ? 'rgba(239,51,64,0.18)'
                    : 'rgba(239,51,64,0.14)'
                  : isDark
                    ? 'rgba(255,255,255,0.06)'
                    : 'rgba(0,0,0,0.05)',
                borderWidth: 1,
                borderColor: active ? accent : isDark ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.07)',
                transform: [{ scale: pressed ? 0.96 : 1 }],
              })}
            >
              <Icon size={15} color={active ? accent : muted} strokeWidth={2} />
              <Text
                className={active ? 'font-vazir-semibold' : 'font-vazir-medium'}
                style={{ color: active ? accent : foreground, fontSize: 12.5 }}
              >
                {s.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  if (segment === 'maddahs') {
    return (
      <PageEnter style={{ backgroundColor: background }}>
        <ScrollView
          contentContainerStyle={{
            paddingTop: insets.top + 14,
            paddingHorizontal: 16,
            paddingBottom: bottomPadding,
          }}
          showsVerticalScrollIndicator={false}
        >
          {header}
          <MaddahGrid />
        </ScrollView>
      </PageEnter>
    );
  }

  return (
    <PageEnter style={{ backgroundColor: background }}>
      <FlatList
        data={isLoading || isError ? [] : items}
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
        ListHeaderComponent={header}
        renderItem={({ item, index }) => (
          <CeremonyCard
            item={item}
            index={index}
            isDark={isDark}
            onOpen={() =>
              router.push({
                pathname: '/ceremony/[id]',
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
            <EmptyStateView title="مراسمی برای نمایش یافت نشد." />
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
    </PageEnter>
  );
}

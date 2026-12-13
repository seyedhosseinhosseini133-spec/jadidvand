import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { ArrowDownUp, ChevronLeft, ChevronRight, Filter, Search, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, useThemeColor } from 'heroui-native';
import { useUniwind } from 'uniwind';

import { GlassCard } from '@/components/jadidvand/GlassCard';
import {
  EmptyStateView,
  ErrorStateView,
  LoadingSkeletonList,
} from '@/components/jadidvand/StateViews';
import { VideoCard } from '@/components/jadidvand/VideoCard';
import { fetchVideos } from '@/lib/jadidvandApi';
import { STYLE_FILTERS, toPersianDigits } from '@/lib/jadidvandTypes';
import { usePlayerStore } from '@/lib/playerStore';

export default function VideosArchiveScreen() {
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

  return (
    <View style={{ flex: 1, backgroundColor: background }}>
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
                آرشیو ویدئوها
              </Text>
              <Text className="font-vazir" style={{ color: muted, fontSize: 12 }}>
                {toPersianDigits(displayedItems.length)} ویدئو
              </Text>
            </View>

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
                      ? 'rgba(212, 175, 106, 0.18)'
                      : 'rgba(154, 116, 50, 0.14)'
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
        renderItem={({ item }) => (
          <VideoCard
            item={item}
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
          <View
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
          </View>
        </View>
      </Modal>
    </View>
  );
}

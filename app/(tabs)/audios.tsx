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

import { AudioRow } from '@/components/jadidvand/AudioRow';
import { GlassCard } from '@/components/jadidvand/GlassCard';
import { PageEnter } from '@/components/jadidvand/PageEnter';
import {
  EmptyStateView,
  ErrorStateView,
  LoadingSkeletonList,
} from '@/components/jadidvand/StateViews';
import { fetchAudios, searchArchive } from '@/lib/jadidvandApi';
import {
  AUDIO_PAGE_SIZES,
  STYLE_FILTERS,
  toPersianDigits,
  type AudioItem,
} from '@/lib/jadidvandTypes';
import { usePlayerStore } from '@/lib/playerStore';

export default function AudiosArchiveScreen() {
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
  const [pageSize, setPageSize] = useState<number>(50);
  const [order, setOrder] = useState<'newest' | 'oldest'>('newest');
  const [styleFilter, setStyleFilter] = useState<string>('');
  const [occasion, setOccasion] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [deepSearchMode, setDeepSearchMode] = useState(false);
  const [occasionModalOpen, setOccasionModalOpen] = useState(false);

  const archiveQuery = useQuery({
    queryKey: ['audios', page, pageSize, order, styleFilter, occasion],
    queryFn: () =>
      fetchAudios({
        page,
        pageSize,
        order,
        style: styleFilter || undefined,
        occasion: occasion || undefined,
      }),
    enabled: !deepSearchMode,
  });

  const deepSearchQuery = useQuery({
    queryKey: ['audios-deep-search', searchQuery.trim()],
    queryFn: () => searchArchive(searchQuery.trim()),
    enabled: deepSearchMode && searchQuery.trim().length > 1,
  });

  const occasions = archiveQuery.data?.occasions ?? [];
  const activeOccasionLabel = occasions.find((o) => o.id === occasion)?.label ?? 'همه مناسبت‌ها';

  const displayedItems: AudioItem[] = useMemo(() => {
    if (deepSearchMode) {
      return deepSearchQuery.data?.audios ?? [];
    }
    const items = archiveQuery.data?.items ?? [];
    const q = searchQuery.trim();
    if (!q) return items;
    return items.filter((item) => item.title.includes(q) || item.style.includes(q));
  }, [archiveQuery.data?.items, deepSearchMode, deepSearchQuery.data?.audios, searchQuery]);

  const isLoading = deepSearchMode ? deepSearchQuery.isLoading : archiveQuery.isLoading;
  const isError = deepSearchMode ? deepSearchQuery.isError : archiveQuery.isError;
  const errorObj = deepSearchMode ? deepSearchQuery.error : archiveQuery.error;
  const pagination = archiveQuery.data?.pagination;

  const bottomPadding = Math.max(insets.bottom, 16) + (hasMiniPlayer ? 168 : 104);

  const resetFilters = () => {
    setStyleFilter('');
    setOccasion('');
    setSearchQuery('');
    setDeepSearchMode(false);
    setPage(1);
  };

  return (
    <PageEnter style={{ backgroundColor: background }}>
      <FlatList
        data={isLoading || isError ? [] : displayedItems}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{
          paddingTop: insets.top + 14,
          paddingHorizontal: 16,
          paddingBottom: bottomPadding,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={archiveQuery.isRefetching}
            onRefresh={() => void archiveQuery.refetch()}
            tintColor={accent}
          />
        }
        ListHeaderComponent={
          <View style={{ marginBottom: 14 }}>
            {/* Title & count */}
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
                آرشیو صوت‌ها
              </Text>
              <Text className="font-vazir" style={{ color: muted, fontSize: 12 }}>
                {toPersianDigits(displayedItems.length)} فایل
              </Text>
            </View>

            {/* Search bar (title + deep lyrics search) */}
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
                  onChangeText={(text) => {
                    setSearchQuery(text);
                    if (!text.trim()) setDeepSearchMode(false);
                  }}
                  onSubmitEditing={() => {
                    if (searchQuery.trim().length > 1) {
                      setDeepSearchMode(true);
                    }
                  }}
                  placeholder="جست‌وجو در عنوان یا متن مداحی..."
                  placeholderTextColor={muted}
                  returnKeyType="search"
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
                  <Pressable
                    onPress={() => {
                      setSearchQuery('');
                      setDeepSearchMode(false);
                    }}
                    hitSlop={8}
                  >
                    <X size={17} color={muted} strokeWidth={2} />
                  </Pressable>
                ) : null}
              </View>
            </GlassCard>

            {/* Deep full-text search toggle */}
            {searchQuery.trim().length > 1 ? (
              <View
                style={{
                  flexDirection: 'row-reverse',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginTop: 8,
                }}
              >
                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setDeepSearchMode((prev) => !prev);
                  }}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 999,
                    backgroundColor: deepSearchMode
                      ? accent
                      : isDark
                        ? 'rgba(255,255,255,0.08)'
                        : 'rgba(0,0,0,0.06)',
                  }}
                >
                  <Text
                    className="font-vazir-medium"
                    style={{
                      color: deepSearchMode ? '#121214' : foreground,
                      fontSize: 12,
                    }}
                  >
                    {deepSearchMode
                      ? 'در حال جست‌وجو در متن تمام صوت‌های سایت'
                      : 'جست‌وجوی عمیق در متن تمام صوت‌ها'}
                  </Text>
                </Pressable>
              </View>
            ) : null}

            {/* Style filter chips */}
            {!deepSearchMode ? (
              <>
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
                          style={{
                            color: active ? '#121214' : foreground,
                            fontSize: 12,
                          }}
                        >
                          {s.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {/* Occasion + Sort + PageSize row */}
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
                      paddingHorizontal: 12,
                      borderRadius: 14,
                      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)',
                      borderWidth: 1,
                      borderColor: isDark ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.07)',
                    }}
                  >
                    <ArrowDownUp size={14} color={accent} strokeWidth={2} />
                    <Text
                      numberOfLines={1}
                      className="font-vazir-medium"
                      style={{ color: foreground, fontSize: 12 }}
                    >
                      {order === 'newest' ? 'جدیدترین' : 'قدیمی‌ترین'}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      void Haptics.selectionAsync();
                      const idx = AUDIO_PAGE_SIZES.findIndex((s) => s === pageSize);
                      const next = AUDIO_PAGE_SIZES[(idx + 1) % AUDIO_PAGE_SIZES.length];
                      setPageSize(next);
                      setPage(1);
                    }}
                    style={{
                      paddingVertical: 8,
                      paddingHorizontal: 10,
                      borderRadius: 14,
                      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)',
                      borderWidth: 1,
                      borderColor: isDark ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.07)',
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      className="font-vazir-medium"
                      style={{ color: muted, fontSize: 12 }}
                    >
                      {toPersianDigits(pageSize)} تایی
                    </Text>
                  </Pressable>
                </View>
              </>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <AudioRow
            item={item}
            queue={displayedItems}
            onOpenPlayer={() => router.push('/player')}
          />
        )}
        ListEmptyComponent={
          isLoading ? (
            <LoadingSkeletonList count={6} />
          ) : isError ? (
            <ErrorStateView
              message={errorObj instanceof Error ? errorObj.message : undefined}
              onRetry={() =>
                void (deepSearchMode ? deepSearchQuery.refetch() : archiveQuery.refetch())
              }
            />
          ) : (
            <EmptyStateView
              title="هیچ صوتی با این فیلتر یافت نشد."
              actionLabel="پاک کردن فیلترها"
              onAction={resetFilters}
            />
          )
        }
        ListFooterComponent={
          !deepSearchMode && pagination && pagination.totalPages > 1 ? (
            <GlassCard rounded={18} className="mt-2">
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

      {/* Occasion Picker Modal */}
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
                style={{
                  paddingVertical: 13,
                  paddingHorizontal: 12,
                  borderRadius: 14,
                  backgroundColor:
                    occasion === ''
                      ? isDark
                        ? 'rgba(239,51,64,0.16)'
                        : 'rgba(239,51,64,0.14)'
                      : 'transparent',
                }}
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

              {occasions.map((occ) => {
                const selected = occasion === occ.id;
                return (
                  <Pressable
                    key={occ.id}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setOccasion(occ.id);
                      setPage(1);
                      setOccasionModalOpen(false);
                    }}
                    style={{
                      paddingVertical: 13,
                      paddingHorizontal: 12,
                      borderRadius: 14,
                      backgroundColor: selected
                        ? isDark
                          ? 'rgba(239,51,64,0.16)'
                          : 'rgba(239,51,64,0.14)'
                        : 'transparent',
                    }}
                  >
                    <Text
                      className="font-vazir-medium"
                      style={{
                        color: selected ? accent : foreground,
                        fontSize: 14,
                        textAlign: 'right',
                      }}
                    >
                      {occ.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </PageEnter>
  );
}

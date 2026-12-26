import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, Image, Pressable, RefreshControl, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, useThemeColor } from 'heroui-native';
import { useUniwind } from 'uniwind';

import { GlassCard } from '@/components/jadidvand/GlassCard';
import { PageEnter } from '@/components/jadidvand/PageEnter';
import {
  EmptyStateView,
  ErrorStateView,
  LoadingSkeletonList,
} from '@/components/jadidvand/StateViews';
import { fetchCeremonies } from '@/lib/jadidvandApi';
import { CEREMONY_PAGE_SIZES, toPersianDigits } from '@/lib/jadidvandTypes';
import { usePlayerStore } from '@/lib/playerStore';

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
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);

  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['ceremonies', page, pageSize],
    queryFn: () => fetchCeremonies({ page, pageSize }),
  });

  const items = data?.items ?? [];
  const pagination = data?.pagination;
  const bottomPadding = Math.max(insets.bottom, 16) + (hasMiniPlayer ? 168 : 104);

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
        ListHeaderComponent={
          <View
            style={{
              flexDirection: 'row-reverse',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 4,
            }}
          >
            <Text
              className="font-vazir-bold"
              style={{ color: foreground, fontSize: 21, textAlign: 'right' }}
            >
              مراسمات
            </Text>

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
          </View>
        }
        renderItem={({ item }) => (
          <GlassCard rounded={22} elevated>
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/ceremony/[id]',
                  params: { id: String(item.id) },
                })
              }
            >
              <Image
                source={{ uri: item.poster }}
                style={{
                  width: '100%',
                  height: 196,
                  backgroundColor: isDark ? '#181A20' : '#E8E4DC',
                }}
                resizeMode="cover"
              />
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

                  <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 3 }}>
                    <Text className="font-vazir-semibold" style={{ color: accent, fontSize: 13 }}>
                      مشاهده جزئیات
                    </Text>
                    <ChevronLeft size={16} color={accent} strokeWidth={2} />
                  </View>
                </View>
              </View>
            </Pressable>
          </GlassCard>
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

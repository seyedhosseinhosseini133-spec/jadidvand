import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { ArrowRight, ChevronLeft, Users } from 'lucide-react-native';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeColor } from 'heroui-native';
import { useUniwind } from 'uniwind';

import { GlassCard } from '@/components/jadidvand/GlassCard';
import { PageEnter } from '@/components/jadidvand/PageEnter';
import { ErrorStateView, LoadingSkeletonList } from '@/components/jadidvand/StateViews';
import { fetchMasterIndex } from '@/lib/masterApi';
import { toPersianDigits } from '@/lib/jadidvandTypes';
import { masterSourceLabel, type MasterMaddahSummary } from '@/lib/masterTypes';
import { goBackOrReplace } from '@/lib/navigation';

function MaddahCard({
  item,
  isDark,
  onPress,
}: {
  item: MasterMaddahSummary;
  isDark: boolean;
  onPress: () => void;
}) {
  const [foreground, muted, accent] = useThemeColor(['foreground', 'muted', 'accent']);
  const counts = item.counts;

  return (
    <GlassCard rounded={20} style={{ width: '47.5%' }}>
      <Pressable
        onPress={onPress}
        style={{
          padding: 14,
          alignItems: 'flex-end',
          gap: 8,
          minHeight: 132,
          justifyContent: 'space-between',
        }}
      >
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: isDark ? 'rgba(239,51,64,0.16)' : 'rgba(239,51,64,0.1)',
            borderWidth: 1,
            borderColor: 'rgba(239,51,64,0.4)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text className="font-vazir-bold" style={{ color: accent, fontSize: 18 }}>
            {item.name.trim().charAt(0)}
          </Text>
        </View>

        <View style={{ alignItems: 'flex-end', gap: 4, width: '100%' }}>
          <Text
            numberOfLines={1}
            className="font-vazir-semibold"
            style={{ color: foreground, fontSize: 14, textAlign: 'right', width: '100%' }}
          >
            {item.name}
          </Text>
          <Text
            className="font-vazir"
            style={{ color: muted, fontSize: 11, textAlign: 'right', width: '100%' }}
          >
            {`${toPersianDigits(counts.audio)} صوت · ${toPersianDigits(counts.video)} ویدیو · ${toPersianDigits(counts.poster)} پوستر`}
          </Text>
          <View
            style={{
              flexDirection: 'row-reverse',
              flexWrap: 'wrap',
              gap: 4,
              justifyContent: 'flex-end',
              width: '100%',
            }}
          >
            {item.sources.slice(0, 3).map((source) => (
              <Text
                key={source}
                className="font-vazir"
                style={{
                  color: muted,
                  fontSize: 10,
                  backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.05)',
                  borderRadius: 8,
                  paddingHorizontal: 7,
                  paddingVertical: 2,
                }}
              >
                {masterSourceLabel(source)}
              </Text>
            ))}
            <ChevronLeft size={14} color={accent} strokeWidth={2} />
          </View>
        </View>
      </Pressable>
    </GlassCard>
  );
}

export default function MaddahanScreen() {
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

  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['master-index'],
    queryFn: fetchMasterIndex,
    staleTime: 1000 * 60 * 30,
  });

  const maddahs = data?.maddahs ?? [];
  const totalItems = maddahs.reduce((sum, m) => sum + (m.total || 0), 0);

  return (
    <PageEnter style={{ backgroundColor: background }}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingHorizontal: 16,
          paddingBottom: Math.max(insets.bottom, 28) + 40,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={accent} />
        }
      >
        {/* Header */}
        <View
          style={{
            flexDirection: 'row-reverse',
            alignItems: 'center',
            gap: 10,
            marginBottom: 16,
          }}
        >
          <Pressable
            onPress={() => goBackOrReplace('/(tabs)/(home)')}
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

          <GlassCard rounded={18} elevated style={{ flex: 1 }}>
            <View
              style={{
                flexDirection: 'row-reverse',
                alignItems: 'center',
                paddingHorizontal: 14,
                paddingVertical: 12,
                gap: 10,
              }}
            >
              <Users size={20} color={accent} strokeWidth={2} />
              <View style={{ flex: 1, alignItems: 'flex-end' }}>
                <Text
                  className="font-vazir-bold"
                  style={{ color: foreground, fontSize: 15, textAlign: 'right' }}
                >
                  مداحین
                </Text>
                <Text
                  className="font-vazir"
                  style={{ color: muted, fontSize: 11, textAlign: 'right', marginTop: 2 }}
                >
                  {isLoading
                    ? 'در حال بارگذاری فهرست...'
                    : `${toPersianDigits(maddahs.length)} مداح · ${toPersianDigits(totalItems)} اثر قابل دانلود`}
                </Text>
              </View>
            </View>
          </GlassCard>
        </View>

        {isLoading ? (
          <LoadingSkeletonList count={6} />
        ) : isError || !data ? (
          <ErrorStateView
            message={error instanceof Error ? error.message : undefined}
            onRetry={() => void refetch()}
          />
        ) : (
          <View
            style={{
              flexDirection: 'row-reverse',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            {maddahs.map((item) => (
              <MaddahCard
                key={item.slug}
                item={item}
                isDark={isDark}
                onPress={() => {
                  void Haptics.selectionAsync();
                  router.push({ pathname: '/maddahan/[slug]', params: { slug: item.slug } });
                }}
              />
            ))}
          </View>
        )}

        {data && maddahs.length > 0 ? (
          <Text
            className="font-vazir"
            style={{
              color: muted,
              fontSize: 11,
              textAlign: 'center',
              marginTop: 22,
              lineHeight: 20,
            }}
          >
            {`منابع: جدیدوند، یبر، مداحی آنلاین، کآشوب، نوا و رادیو نینوا${totalItems > 0 ? ` — ${toPersianDigits(totalItems)} اثر` : ''}`}
          </Text>
        ) : null}
      </ScrollView>
    </PageEnter>
  );
}

import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useThemeColor } from 'heroui-native';
import { useUniwind } from 'uniwind';

import { GlassCard } from '@/components/jadidvand/GlassCard';
import { ErrorStateView, LoadingSkeletonList } from '@/components/jadidvand/StateViews';
import { fetchMasterIndex } from '@/lib/masterApi';
import { toPersianDigits } from '@/lib/jadidvandTypes';
import { masterSourceLabel, type MasterMaddahSummary } from '@/lib/masterTypes';

function useMasterIndex() {
  return useQuery({
    queryKey: ['master-index'],
    queryFn: fetchMasterIndex,
    staleTime: 1000 * 60 * 30,
  });
}

/* -------------------------------------------------------------------------- */
/* Horizontal chip strip — used as the overlay header of the reels feed and    */
/* above the explore grid. One chip per maddah, tap → maddah detail.           */
/* -------------------------------------------------------------------------- */

export function MaddahChipStrip({
  variant = 'light',
  style,
}: {
  variant?: 'light' | 'overlay';
  style?: object;
}) {
  const router = useRouter();
  const { theme } = useUniwind();
  const isDark = theme === 'dark';
  const [foreground, muted, accent] = useThemeColor(['foreground', 'muted', 'accent']);
  const { data, isLoading } = useMasterIndex();

  const maddahs = data?.maddahs ?? [];
  if (!isLoading && maddahs.length === 0) return null;

  const overlay = variant === 'overlay';
  const pillBg = overlay ? 'rgba(10, 12, 16, 0.55)' : isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.05)';
  const pillBorder = overlay ? 'rgba(255,255,255,0.16)' : isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.07)';
  const labelColor = overlay ? '#F2F1EE' : foreground;
  const subColor = overlay ? 'rgba(255,255,255,0.6)' : muted;

  return (
    <Animated.View entering={FadeInDown.duration(420)} style={style}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingVertical: 2 }}
        keyboardShouldPersistTaps="handled"
      >
        {isLoading ? (
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8, paddingVertical: 6 }}>
            <ActivityIndicator size="small" color="#ff4654" />
            <Text className="font-vazir" style={{ color: subColor, fontSize: 11.5 }}>
              در حال بارگذاری مداحین...
            </Text>
          </View>
        ) : (
          maddahs.map((item) => (
            <Pressable
              key={item.slug}
              onPress={() => {
                void Haptics.selectionAsync();
                router.push({ pathname: '/maddahan/[slug]', params: { slug: item.slug } });
              }}
              style={({ pressed }) => ({
                flexDirection: 'row-reverse',
                alignItems: 'center',
                gap: 7,
                paddingVertical: 6,
                paddingHorizontal: 10,
                borderRadius: 999,
                backgroundColor: pillBg,
                borderWidth: 1,
                borderColor: pressed ? accent : pillBorder,
                transform: [{ scale: pressed ? 0.96 : 1 }],
              })}
            >
              <View
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  backgroundColor: 'rgba(239, 51, 64, 0.9)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text className="font-vazir-bold" style={{ color: '#FFFFFF', fontSize: 12 }}>
                  {item.name.trim().charAt(0)}
                </Text>
              </View>
              <Text numberOfLines={1} className="font-vazir-medium" style={{ color: labelColor, fontSize: 12 }}>
                {item.name}
              </Text>
            </Pressable>
          ))
        )}
      </ScrollView>
    </Animated.View>
  );
}

/* -------------------------------------------------------------------------- */
/* Animated grid of all 18 maddahs — shown inside the ceremonies tab segment.  */
/* -------------------------------------------------------------------------- */

function MaddahGridCard({
  item,
  isDark,
  index,
  onPress,
}: {
  item: MasterMaddahSummary;
  isDark: boolean;
  index: number;
  onPress: () => void;
}) {
  const [foreground, muted, accent] = useThemeColor(['foreground', 'muted', 'accent']);
  const counts = item.counts;

  return (
    <Animated.View
      entering={FadeInDown.delay(Math.min(index, 12) * 55)
        .duration(460)
        .springify()
        .damping(16)}
      style={{ width: '47.5%' }}
    >
      <GlassCard rounded={20}>
        <Pressable
          onPress={onPress}
          style={({ pressed }) => ({
            padding: 14,
            alignItems: 'flex-end',
            gap: 8,
            minHeight: 132,
            justifyContent: 'space-between',
            transform: [{ scale: pressed ? 0.97 : 1 }],
            opacity: pressed ? 0.9 : 1,
          })}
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
            </View>
          </View>
        </Pressable>
      </GlassCard>
    </Animated.View>
  );
}

export function MaddahGrid() {
  const router = useRouter();
  const { theme } = useUniwind();
  const isDark = theme === 'dark';
  const [muted] = useThemeColor(['muted']);
  const { data, isLoading, isError, error, refetch } = useMasterIndex();

  const maddahs = data?.maddahs ?? [];
  const totalItems = maddahs.reduce((sum, m) => sum + (m.total || 0), 0);

  if (isLoading) return <LoadingSkeletonList count={6} />;
  if (isError || !data) {
    return (
      <ErrorStateView
        message={error instanceof Error ? error.message : undefined}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <Animated.View entering={FadeIn.duration(320)}>
      <View
        style={{
          flexDirection: 'row-reverse',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 12,
        }}
      >
        <Text className="font-vazir-semibold" style={{ color: muted, fontSize: 12 }}>
          {`${toPersianDigits(maddahs.length)} مداح · ${toPersianDigits(totalItems)} اثر قابل دانلود`}
        </Text>
        <Text className="font-vazir" style={{ color: muted, fontSize: 11 }}>
          از ۶ سایت · همه قابل دانلود
        </Text>
      </View>

      <View
        style={{
          flexDirection: 'row-reverse',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        {maddahs.map((item, index) => (
          <MaddahGridCard
            key={item.slug}
            item={item}
            isDark={isDark}
            index={index}
            onPress={() => {
              void Haptics.selectionAsync();
              router.push({ pathname: '/maddahan/[slug]', params: { slug: item.slug } });
            }}
          />
        ))}
      </View>

      <Text
        className="font-vazir"
        style={{ color: muted, fontSize: 11, textAlign: 'center', marginTop: 18, lineHeight: 20 }}
      >
        {`منابع: جدیدوند، یبر، مداحی آنلاین، کآشوب، نوا و رادیو نینوا${totalItems > 0 ? ` — ${toPersianDigits(totalItems)} اثر` : ''}`}
      </Text>
    </Animated.View>
  );
}

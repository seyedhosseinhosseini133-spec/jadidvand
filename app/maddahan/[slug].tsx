import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import {
  ArrowRight,
  Check,
  Download,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Music,
  Pause,
  Play,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeColor } from 'heroui-native';
import { useUniwind } from 'uniwind';

import { GlassCard } from '@/components/jadidvand/GlassCard';
import { PageEnter } from '@/components/jadidvand/PageEnter';
import { ErrorStateView, LoadingSkeletonList } from '@/components/jadidvand/StateViews';
import { downloadFallbackExt, downloadMedia } from '@/lib/downloader';
import { toPersianDigits } from '@/lib/jadidvandTypes';
import { fetchMasterMaddah } from '@/lib/masterApi';
import {
  masterSourceLabel,
  masterTrackId,
  MASTER_TYPE_LABELS,
  type MasterItem,
  type MasterItemType,
} from '@/lib/masterTypes';
import { usePlayerStore } from '@/lib/playerStore';
import { goBackOrReplace } from '@/lib/navigation';

const TABS: { key: MasterItemType; label: string; icon: typeof Music }[] = [
  { key: 'audio', label: 'صوت', icon: Music },
  { key: 'video', label: 'ویدیو', icon: Film },
  { key: 'poster', label: 'پوستر', icon: ImageIcon },
];

type BusyState = 'idle' | 'working' | 'saved' | 'opened';

export default function MaddahDetailScreen() {
  const insets = useSafeAreaInsets();
  const { theme } = useUniwind();
  const isDark = theme === 'dark';
  const [background, foreground, muted, accent] = useThemeColor([
    'background',
    'foreground',
    'muted',
    'accent',
  ]);

  const params = useLocalSearchParams<{ slug: string }>();
  const slug = typeof params.slug === 'string' ? params.slug : '';

  const [tab, setTab] = useState<MasterItemType>('audio');
  const [busy, setBusy] = useState<Record<string, BusyState>>({});

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['master-maddah', slug],
    queryFn: () => fetchMasterMaddah(slug),
    enabled: slug.length > 0,
    staleTime: 1000 * 60 * 30,
  });

  const items = useMemo(() => data?.items ?? [], [data]);

  const grouped = useMemo(() => {
    const map: Record<MasterItemType, MasterItem[]> = { audio: [], video: [], poster: [] };
    for (const item of items) map[item.type].push(item);
    return map;
  }, [items]);

  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const isLoadingTrack = usePlayerStore((s) => s.isLoading);
  const playTrack = usePlayerStore((s) => s.playTrack);

  const audioQueue = useMemo(
    () =>
      grouped.audio.map((item) => ({
        id: masterTrackId(item),
        title: item.title,
        style: masterSourceLabel(item.source),
        thumbnail: item.poster ?? '',
        audioUrl: item.mediaUrl,
        pageUrl: item.pageUrl ?? '',
      })),
    [grouped.audio],
  );

  const visibleItems = grouped[tab];
  const counts = {
    audio: grouped.audio.length,
    video: grouped.video.length,
    poster: grouped.poster.length,
  };

  const handlePlay = (item: MasterItem) => {
    void Haptics.selectionAsync();
    const index = audioQueue.findIndex((t) => t.id === masterTrackId(item));
    if (index < 0) return;
    void playTrack(audioQueue[index], audioQueue);
  };

  const handleDownload = (item: MasterItem) => {
    const state = busy[item.id];
    if (state === 'working' || state === 'saved' || state === 'opened') return;
    void Haptics.selectionAsync();
    setBusy((prev) => ({ ...prev, [item.id]: 'working' }));
    void downloadMedia(item.mediaUrl, item.title, downloadFallbackExt(item.type))
      .then((result) => setBusy((prev) => ({ ...prev, [item.id]: result })))
      .catch(() => setBusy((prev) => ({ ...prev, [item.id]: 'idle' })));
  };

  const openSource = (item: MasterItem) => {
    if (!item.pageUrl) return;
    void Haptics.selectionAsync();
    if (typeof window !== 'undefined') {
      window.open(item.pageUrl, '_blank', 'noopener');
    }
  };

  const bottomPadding = Math.max(insets.bottom, 24) + (currentTrack ? 168 : 96);

  const renderActions = (item: MasterItem) => {
    const state = busy[item.id] ?? 'idle';
    const trackId = masterTrackId(item);
    const isCurrent = item.type === 'audio' && currentTrack?.id === trackId;
    return (
      <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6 }}>
        {item.type === 'audio' ? (
          <Pressable
            onPress={() => handlePlay(item)}
            hitSlop={8}
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: isDark ? 'rgba(239,51,64,0.18)' : 'rgba(239,51,64,0.12)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            accessibilityLabel={isCurrent && isPlaying ? 'توقف پخش' : 'پخش'}
          >
            {isCurrent && (isPlaying || isLoadingTrack) ? (
              <Pause size={16} color={accent} strokeWidth={2.2} fill={accent} />
            ) : (
              <Play size={16} color={accent} strokeWidth={2.2} fill={accent} />
            )}
          </Pressable>
        ) : null}

        <Pressable
          onPress={() => handleDownload(item)}
          hitSlop={8}
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor:
              state === 'saved' || state === 'opened'
                ? 'rgba(46,204,113,0.16)'
                : isDark
                  ? 'rgba(255,255,255,0.08)'
                  : 'rgba(0,0,0,0.06)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
          accessibilityLabel="دانلود"
        >
          {state === 'saved' || state === 'opened' ? (
            <Check size={16} color='#2ECC71' strokeWidth={2.4} />
          ) : (
            <Download size={16} color={state === 'working' ? accent : foreground} strokeWidth={2} />
          )}
        </Pressable>

        {item.pageUrl ? (
          <Pressable
            onPress={() => openSource(item)}
            hitSlop={8}
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            accessibilityLabel="مشاهده در سایت"
          >
            <ExternalLink size={15} color={muted} strokeWidth={2} />
          </Pressable>
        ) : null}
      </View>
    );
  };

  const renderRow = (item: MasterItem) => (
    <GlassCard key={`${item.source}-${item.id}`} rounded={18}>
      <View
        style={{
          flexDirection: 'row-reverse',
          alignItems: 'center',
          padding: 10,
          gap: 10,
        }}
      >
        {item.poster ? (
          <Image
            source={{ uri: item.poster }}
            style={{
              width: 54,
              height: 54,
              borderRadius: 12,
              backgroundColor: isDark ? '#181A20' : '#E8E4DC',
            }}
            resizeMode="cover"
          />
        ) : (
          <View
            style={{
              width: 54,
              height: 54,
              borderRadius: 12,
              backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Music size={20} color={muted} strokeWidth={1.8} />
          </View>
        )}

        <View style={{ flex: 1, alignItems: 'flex-end', gap: 3 }}>
          <Text
            numberOfLines={2}
            className="font-vazir-medium"
            style={{
              color: foreground,
              fontSize: 13,
              lineHeight: 21,
              textAlign: 'right',
              width: '100%',
            }}
          >
            {item.title}
          </Text>
          <View
            style={{
              flexDirection: 'row-reverse',
              alignItems: 'center',
              gap: 6,
              flexWrap: 'wrap',
              justifyContent: 'flex-end',
            }}
          >
            <Text
              className="font-vazir"
              style={{
                color: accent,
                fontSize: 10,
                backgroundColor: isDark ? 'rgba(239,51,64,0.14)' : 'rgba(239,51,64,0.08)',
                borderRadius: 8,
                paddingHorizontal: 7,
                paddingVertical: 2,
              }}
            >
              {masterSourceLabel(item.source)}
            </Text>
            <Text className="font-vazir" style={{ color: muted, fontSize: 10 }}>
              {MASTER_TYPE_LABELS[item.type]}
            </Text>
          </View>
        </View>

        {renderActions(item)}
      </View>
    </GlassCard>
  );

  const renderPosterGrid = () => (
    <View
      style={{
        flexDirection: 'row-reverse',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        gap: 12,
      }}
    >
      {visibleItems.map((item) => (
        <GlassCard key={`${item.source}-${item.id}`} rounded={18} style={{ width: '47.5%' }}>
          <View style={{ padding: 8, gap: 8 }}>
            <Image
              source={{ uri: item.mediaUrl }}
              style={{
                width: '100%',
                height: 210,
                borderRadius: 12,
                backgroundColor: isDark ? '#181A20' : '#E8E4DC',
              }}
              resizeMode="cover"
            />
            <Text
              numberOfLines={2}
              className="font-vazir-medium"
              style={{ color: foreground, fontSize: 12, lineHeight: 20, textAlign: 'right' }}
            >
              {item.title}
            </Text>
            <View
              style={{
                flexDirection: 'row-reverse',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 6,
              }}
            >
              <Pressable
                onPress={() => handleDownload(item)}
                hitSlop={6}
                style={{
                  flexDirection: 'row-reverse',
                  alignItems: 'center',
                  gap: 5,
                  backgroundColor: isDark ? 'rgba(239,51,64,0.18)' : 'rgba(239,51,64,0.12)',
                  borderRadius: 12,
                  paddingHorizontal: 10,
                  paddingVertical: 7,
                }}
              >
                {busy[item.id] === 'saved' || busy[item.id] === 'opened' ? (
                  <Check size={13} color='#2ECC71' strokeWidth={2.4} />
                ) : (
                  <Download size={13} color={accent} strokeWidth={2} />
                )}
                <Text className="font-vazir-medium" style={{ color: accent, fontSize: 11 }}>
                  {busy[item.id] === 'working' ? 'در حال ذخیره...' : 'دانلود'}
                </Text>
              </Pressable>

              {item.pageUrl ? (
                <Pressable onPress={() => openSource(item)} hitSlop={6}>
                  <ExternalLink size={16} color={muted} strokeWidth={2} />
                </Pressable>
              ) : null}
            </View>
          </View>
        </GlassCard>
      ))}
    </View>
  );

  return (
    <PageEnter style={{ backgroundColor: background }}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingHorizontal: 16,
          paddingBottom: bottomPadding,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View
          style={{
            flexDirection: 'row-reverse',
            alignItems: 'center',
            gap: 10,
            marginBottom: 14,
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

          <GlassCard rounded={18} elevated style={{ flex: 1 }}>
            <View style={{ paddingHorizontal: 14, paddingVertical: 12, alignItems: 'flex-end' }}>
              <Text
                numberOfLines={1}
                className="font-vazir-bold"
                style={{ color: foreground, fontSize: 15, textAlign: 'right', width: '100%' }}
              >
                {data?.name ?? slug}
              </Text>
              <Text
                className="font-vazir"
                style={{ color: muted, fontSize: 11, textAlign: 'right', marginTop: 2 }}
              >
                {isLoading
                  ? 'در حال بارگذاری آثار...'
                  : `${toPersianDigits(counts.audio)} صوت · ${toPersianDigits(counts.video)} ویدیو · ${toPersianDigits(counts.poster)} پوستر`}
              </Text>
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
          <>
            {/* Tabs */}
            <GlassCard rounded={16} style={{ marginBottom: 14 }}>
              <View
                style={{
                  flexDirection: 'row-reverse',
                  padding: 5,
                  gap: 5,
                }}
              >
                {TABS.map((t) => {
                  const Icon = t.icon;
                  const active = tab === t.key;
                  return (
                    <Pressable
                      key={t.key}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setTab(t.key);
                      }}
                      style={{
                        flex: 1,
                        flexDirection: 'row-reverse',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        paddingVertical: 10,
                        borderRadius: 12,
                        backgroundColor: active
                          ? isDark
                            ? 'rgba(239,51,64,0.2)'
                            : 'rgba(239,51,64,0.12)'
                          : 'transparent',
                        borderWidth: 1,
                        borderColor: active ? 'rgba(239,51,64,0.45)' : 'transparent',
                      }}
                    >
                      <Icon
                        size={15}
                        color={active ? accent : muted}
                        strokeWidth={active ? 2.2 : 1.8}
                      />
                      <Text
                        className={active ? 'font-vazir-semibold' : 'font-vazir'}
                        style={{ color: active ? accent : muted, fontSize: 12 }}
                      >
                        {t.label}
                      </Text>
                      <Text
                        className="font-vazir"
                        style={{
                          color: active ? accent : muted,
                          fontSize: 10,
                          opacity: 0.8,
                        }}
                      >
                        {toPersianDigits(counts[t.key])}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </GlassCard>

            {/* Items */}
            {visibleItems.length === 0 ? (
              <GlassCard rounded={18}>
                <View style={{ padding: 26, alignItems: 'center', gap: 8 }}>
                  <Text className="font-vazir-medium" style={{ color: foreground, fontSize: 14 }}>
                    {`اثری با نوع «${MASTER_TYPE_LABELS[tab]}» پیدا نشد`}
                  </Text>
                  <Text
                    className="font-vazir"
                    style={{ color: muted, fontSize: 12, textAlign: 'center', lineHeight: 22 }}
                  >
                    منابع دیگر این مداح را بررسی کنید یا تب دیگری را ببینید.
                  </Text>
                </View>
              </GlassCard>
            ) : tab === 'poster' ? (
              renderPosterGrid()
            ) : (
              <View style={{ gap: 10 }}>{visibleItems.map((item) => renderRow(item))}</View>
            )}
          </>
        )}
      </ScrollView>
    </PageEnter>
  );
}

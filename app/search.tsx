import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { ArrowRight, Search, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeColor } from 'heroui-native';
import { useUniwind } from 'uniwind';

import { AudioRow } from '@/components/jadidvand/AudioRow';
import { GlassCard } from '@/components/jadidvand/GlassCard';
import { PageEnter } from '@/components/jadidvand/PageEnter';
import {
  EmptyStateView,
  ErrorStateView,
  LoadingSkeletonList,
} from '@/components/jadidvand/StateViews';
import { VideoCard } from '@/components/jadidvand/VideoCard';
import { searchArchive } from '@/lib/jadidvandApi';
import { toPersianDigits } from '@/lib/jadidvandTypes';
import { goBackOrReplace } from '@/lib/navigation';

type SearchTab = 'all' | 'audios' | 'videos';

export default function GlobalSearchScreen() {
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

  const [input, setInput] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [tab, setTab] = useState<SearchTab>('all');

  const query = useQuery({
    queryKey: ['global-search', submitted],
    queryFn: () => searchArchive(submitted),
    enabled: submitted.trim().length > 1,
  });

  const audios = query.data?.audios ?? [];
  const videos = query.data?.videos ?? [];
  const totalCount = audios.length + videos.length;

  const triggerSearch = () => {
    const q = input.trim();
    if (q.length > 1) {
      void Haptics.selectionAsync();
      setSubmitted(q);
    }
  };

  return (
    <PageEnter style={{ backgroundColor: background }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingHorizontal: 16,
          paddingBottom: Math.max(insets.bottom, 28),
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header + Search Input */}
        <View
          style={{
            flexDirection: 'row-reverse',
            alignItems: 'center',
            gap: 10,
            marginBottom: 14,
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
                paddingHorizontal: 12,
                paddingVertical: 8,
                gap: 8,
              }}
            >
              <Search size={18} color={accent} strokeWidth={2} />
              <TextInput
                value={input}
                onChangeText={setInput}
                onSubmitEditing={triggerSearch}
                autoFocus
                returnKeyType="search"
                placeholder="جست‌وجو در عنوان و متن مداحی‌ها و ویدئوها..."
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
              {input.length > 0 ? (
                <Pressable
                  onPress={() => {
                    setInput('');
                    setSubmitted('');
                  }}
                  hitSlop={8}
                >
                  <X size={17} color={muted} />
                </Pressable>
              ) : null}
            </View>
          </GlassCard>
        </View>

        {!submitted ? (
          <View style={{ marginTop: 10 }}>
            <Text
              className="font-vazir-medium"
              style={{ color: muted, fontSize: 13, textAlign: 'right', marginBottom: 10 }}
            >
              جست‌وجوهای پیشنهادی
            </Text>
            <View
              style={{
                flexDirection: 'row-reverse',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              {['محرم', 'فاطمیه', 'کربلا', 'امام حسین', 'حضرت زهرا', 'اربعین', 'روضه'].map(
                (term) => (
                  <Pressable
                    key={term}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setInput(term);
                      setSubmitted(term);
                    }}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 8,
                      borderRadius: 999,
                      backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.05)',
                    }}
                  >
                    <Text className="font-vazir" style={{ color: foreground, fontSize: 13 }}>
                      {term}
                    </Text>
                  </Pressable>
                ),
              )}
            </View>
          </View>
        ) : query.isLoading ? (
          <LoadingSkeletonList count={5} />
        ) : query.isError ? (
          <ErrorStateView
            message={query.error instanceof Error ? query.error.message : undefined}
            onRetry={() => void query.refetch()}
          />
        ) : totalCount === 0 ? (
          <EmptyStateView
            title={`نتیجه‌ای برای «${submitted}» یافت نشد.`}
            actionLabel="جست‌وجوی جدید"
            onAction={() => {
              setInput('');
              setSubmitted('');
            }}
          />
        ) : (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, marginBottom: 16 }}
            >
              {[
                { key: 'all' as const, label: `همه (${toPersianDigits(totalCount)})` },
                { key: 'audios' as const, label: `صوت‌ها (${toPersianDigits(audios.length)})` },
                { key: 'videos' as const, label: `ویدئوها (${toPersianDigits(videos.length)})` },
              ].map((t) => {
                const active = tab === t.key;
                return (
                  <Pressable
                    key={t.key}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setTab(t.key);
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
                    }}
                  >
                    <Text
                      className={active ? 'font-vazir-semibold' : 'font-vazir-medium'}
                      style={{ color: active ? '#121214' : foreground, fontSize: 12 }}
                    >
                      {t.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {(tab === 'all' || tab === 'audios') && audios.length > 0 ? (
              <View style={{ marginBottom: 18 }}>
                <Text
                  className="font-vazir-bold"
                  style={{
                    color: foreground,
                    fontSize: 15,
                    textAlign: 'right',
                    marginBottom: 10,
                  }}
                >
                  صوت‌ها
                </Text>
                {audios.map((audio) => (
                  <AudioRow
                    key={audio.id}
                    item={audio}
                    queue={audios}
                    onOpenPlayer={() => router.push('/player')}
                  />
                ))}
              </View>
            ) : null}

            {(tab === 'all' || tab === 'videos') && videos.length > 0 ? (
              <View style={{ marginBottom: 18, gap: 12 }}>
                <Text
                  className="font-vazir-bold"
                  style={{ color: foreground, fontSize: 15, textAlign: 'right' }}
                >
                  ویدئوها
                </Text>
                {videos.map((video) => (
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
          </>
        )}
      </ScrollView>
    </PageEnter>
  );
}

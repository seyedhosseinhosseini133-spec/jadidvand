import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { Clock, ExternalLink, Globe, Heart, Moon, Repeat, Sun, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Image, Linking, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeColor } from 'heroui-native';
import { useUniwind } from 'uniwind';

import { AudioRow } from '@/components/jadidvand/AudioRow';
import { GlassCard } from '@/components/jadidvand/GlassCard';
import { EmptyStateView } from '@/components/jadidvand/StateViews';
import { VideoCard } from '@/components/jadidvand/VideoCard';
import { clearApiCache, fetchBio } from '@/lib/jadidvandApi';
import { toPersianDigits } from '@/lib/jadidvandTypes';
import { usePlayerStore } from '@/lib/playerStore';
import { useUserStore } from '@/lib/userStore';

type SectionTab = 'official' | 'favorites' | 'history' | 'settings';

function openUrl(url: string) {
  void Haptics.selectionAsync();
  void Linking.openURL(url);
}

export default function MoreScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useUniwind();
  const isDark = theme === 'dark';
  const [background, foreground, muted, accent, danger] = useThemeColor([
    'background',
    'foreground',
    'muted',
    'accent',
    'danger',
  ]);

  const [activeSection, setActiveSection] = useState<SectionTab>('official');
  const [cacheCleared, setCacheCleared] = useState(false);

  const themeMode = useUserStore((s) => s.themeMode);
  const setThemeMode = useUserStore((s) => s.setThemeMode);
  const favoriteAudios = useUserStore((s) => s.favoriteAudios);
  const favoriteVideos = useUserStore((s) => s.favoriteVideos);
  const history = useUserStore((s) => s.history);
  const clearHistory = useUserStore((s) => s.clearHistory);

  const hasMiniPlayer = usePlayerStore((s) => Boolean(s.currentTrack));
  const continuousPlay = usePlayerStore((s) => s.continuousPlay);
  const toggleContinuousPlay = usePlayerStore((s) => s.toggleContinuousPlay);

  const bioQuery = useQuery({
    queryKey: ['bio'],
    queryFn: fetchBio,
  });

  const bottomPadding = Math.max(insets.bottom, 16) + (hasMiniPlayer ? 168 : 104);

  return (
    <View style={{ flex: 1, backgroundColor: background }}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 14,
          paddingHorizontal: 16,
          paddingBottom: bottomPadding,
        }}
        showsVerticalScrollIndicator={false}
      >
        <Text
          className="font-vazir-bold"
          style={{ color: foreground, fontSize: 21, textAlign: 'right', marginBottom: 14 }}
        >
          بیشتر
        </Text>

        {/* Identity Hero Card */}
        <GlassCard rounded={24} elevated contentClassName="p-4">
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 14 }}>
            <Image
              source={{
                uri: bioQuery.data?.avatar || 'https://jadidvand.ir/media/images/1111.jpg',
              }}
              style={{
                width: 64,
                height: 64,
                borderRadius: 32,
                borderWidth: 2,
                borderColor: accent,
                backgroundColor: isDark ? '#181A20' : '#E8E4DC',
              }}
              resizeMode="cover"
            />
            <View style={{ flex: 1, alignItems: 'flex-end' }}>
              <Text
                className="font-vazir-bold"
                style={{ color: foreground, fontSize: 16, textAlign: 'right' }}
              >
                {bioQuery.data?.title || 'کربلایی محمدرضا جدیدوند'}
              </Text>
              <Text
                className="font-vazir"
                style={{ color: accent, fontSize: 12, marginTop: 3, textAlign: 'right' }}
              >
                {bioQuery.data?.subtitle || 'پایگاه اینترنتی جدیدوند'}
              </Text>
            </View>
          </View>
        </GlassCard>

        {/* Section Switcher */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, marginTop: 16, marginBottom: 16 }}
        >
          {[
            { key: 'official' as const, label: 'صفحات رسمی' },
            {
              key: 'favorites' as const,
              label: `نشان‌شده‌ها (${toPersianDigits(favoriteAudios.length + favoriteVideos.length)})`,
            },
            {
              key: 'history' as const,
              label: `تاریخچه (${toPersianDigits(history.length)})`,
            },
            { key: 'settings' as const, label: 'تنظیمات' },
          ].map((tab) => {
            const active = activeSection === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => {
                  void Haptics.selectionAsync();
                  setActiveSection(tab.key);
                }}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 999,
                  backgroundColor: active
                    ? accent
                    : isDark
                      ? 'rgba(255,255,255,0.07)'
                      : 'rgba(0,0,0,0.05)',
                }}
              >
                <Text
                  numberOfLines={1}
                  className={active ? 'font-vazir-semibold' : 'font-vazir-medium'}
                  style={{ color: active ? '#121214' : foreground, fontSize: 12 }}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Official Pages & About */}
        {activeSection === 'official' ? (
          <View style={{ gap: 14 }}>
            <GlassCard rounded={20} contentClassName="p-4">
              <Text
                className="font-vazir-semibold"
                style={{ color: foreground, fontSize: 14, textAlign: 'right', marginBottom: 8 }}
              >
                درباره پایگاه
              </Text>
              <Text
                className="font-vazir"
                style={{ color: muted, fontSize: 13, lineHeight: 24, textAlign: 'right' }}
              >
                {bioQuery.data?.about ||
                  'پایگاه اینترنتی جدیدوند آرشیو کامل آثار صوتی، تصویری و مراسمات کربلایی محمدرضا جدیدوند است.'}
              </Text>
            </GlassCard>

            <GlassCard rounded={20} contentClassName="p-2">
              {Array.from(
                new Map((bioQuery.data?.socials ?? []).map((s) => [s.url, s])).values(),
              ).map((social, idx) => (
                <Pressable
                  key={social.url}
                  onPress={() => openUrl(social.url)}
                  style={{
                    flexDirection: 'row-reverse',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingVertical: 13,
                    paddingHorizontal: 12,
                    borderTopWidth: idx === 0 ? 0 : 1,
                    borderTopColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)',
                  }}
                >
                  <Text className="font-vazir-medium" style={{ color: foreground, fontSize: 14 }}>
                    {social.name}
                  </Text>
                  <ExternalLink size={16} color={accent} strokeWidth={1.9} />
                </Pressable>
              ))}

              <Pressable
                onPress={() => openUrl('https://jadidvand.ir/')}
                style={{
                  flexDirection: 'row-reverse',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingVertical: 13,
                  paddingHorizontal: 12,
                  borderTopWidth: 1,
                  borderTopColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)',
                }}
              >
                <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8 }}>
                  <Globe size={17} color={accent} strokeWidth={1.9} />
                  <Text className="font-vazir-medium" style={{ color: foreground, fontSize: 14 }}>
                    وب‌سایت رسمی jadidvand.ir
                  </Text>
                </View>
                <ExternalLink size={16} color={accent} strokeWidth={1.9} />
              </Pressable>
            </GlassCard>
          </View>
        ) : null}

        {/* Favorites */}
        {activeSection === 'favorites' ? (
          <View style={{ gap: 14 }}>
            {favoriteAudios.length === 0 && favoriteVideos.length === 0 ? (
              <EmptyStateView
                title="هنوز صوت یا ویدئویی را نشان نکرده‌اید."
                actionLabel="مشاهده آرشیو صوت‌ها"
                onAction={() => router.push('/(tabs)/audios')}
              />
            ) : (
              <>
                {favoriteAudios.length > 0 ? (
                  <View>
                    <View
                      style={{
                        flexDirection: 'row-reverse',
                        alignItems: 'center',
                        gap: 6,
                        marginBottom: 10,
                      }}
                    >
                      <Heart size={16} color={accent} strokeWidth={2} />
                      <Text
                        className="font-vazir-semibold"
                        style={{ color: foreground, fontSize: 15 }}
                      >
                        صوت‌های نشان‌شده
                      </Text>
                    </View>
                    {favoriteAudios.map((audio) => (
                      <AudioRow
                        key={audio.id}
                        item={audio}
                        queue={favoriteAudios}
                        onOpenPlayer={() => router.push('/player')}
                      />
                    ))}
                  </View>
                ) : null}

                {favoriteVideos.length > 0 ? (
                  <View style={{ gap: 12 }}>
                    <Text
                      className="font-vazir-semibold"
                      style={{ color: foreground, fontSize: 15, textAlign: 'right' }}
                    >
                      ویدئوهای نشان‌شده
                    </Text>
                    {favoriteVideos.map((video) => (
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
          </View>
        ) : null}

        {/* History */}
        {activeSection === 'history' ? (
          <View style={{ gap: 10 }}>
            {history.length === 0 ? (
              <EmptyStateView
                title="تاریخچه پخش شما خالی است."
                actionLabel="پخش از آرشیو"
                onAction={() => router.push('/(tabs)/audios')}
              />
            ) : (
              <>
                <View
                  style={{
                    flexDirection: 'row-reverse',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 4,
                  }}
                >
                  <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6 }}>
                    <Clock size={16} color={accent} strokeWidth={2} />
                    <Text
                      className="font-vazir-semibold"
                      style={{ color: foreground, fontSize: 15 }}
                    >
                      آخرین فایل‌های پخش‌شده
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => {
                      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                      clearHistory();
                    }}
                    style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 4 }}
                  >
                    <Trash2 size={14} color={danger} strokeWidth={2} />
                    <Text className="font-vazir-medium" style={{ color: danger, fontSize: 12 }}>
                      پاک کردن
                    </Text>
                  </Pressable>
                </View>

                {history.map((entry) => (
                  <AudioRow
                    key={`${entry.item.id}-${entry.playedAt}`}
                    item={entry.item}
                    queue={history.map((h) => h.item)}
                    onOpenPlayer={() => router.push('/player')}
                  />
                ))}
              </>
            )}
          </View>
        ) : null}

        {/* Settings */}
        {activeSection === 'settings' ? (
          <GlassCard rounded={20} contentClassName="p-2">
            <View
              style={{
                flexDirection: 'row-reverse',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingVertical: 14,
                paddingHorizontal: 12,
              }}
            >
              <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10 }}>
                {themeMode === 'dark' ? (
                  <Moon size={18} color={accent} strokeWidth={1.9} />
                ) : (
                  <Sun size={18} color={accent} strokeWidth={1.9} />
                )}
                <Text className="font-vazir-medium" style={{ color: foreground, fontSize: 14 }}>
                  حالت تاریک
                </Text>
              </View>
              <Switch
                value={themeMode === 'dark'}
                onValueChange={(val) => {
                  void Haptics.selectionAsync();
                  setThemeMode(val ? 'dark' : 'light');
                }}
                trackColor={{ false: '#767577', true: accent }}
              />
            </View>

            <View
              style={{
                flexDirection: 'row-reverse',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingVertical: 14,
                paddingHorizontal: 12,
                borderTopWidth: 1,
                borderTopColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)',
              }}
            >
              <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10 }}>
                <Repeat size={18} color={accent} strokeWidth={1.9} />
                <Text className="font-vazir-medium" style={{ color: foreground, fontSize: 14 }}>
                  پخش پیوسته لیست
                </Text>
              </View>
              <Switch
                value={continuousPlay}
                onValueChange={() => {
                  void Haptics.selectionAsync();
                  toggleContinuousPlay();
                }}
                trackColor={{ false: '#767577', true: accent }}
              />
            </View>

            <Pressable
              onPress={async () => {
                void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                await clearApiCache();
                setCacheCleared(true);
                setTimeout(() => setCacheCleared(false), 2500);
              }}
              style={{
                flexDirection: 'row-reverse',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingVertical: 14,
                paddingHorizontal: 12,
                borderTopWidth: 1,
                borderTopColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)',
              }}
            >
              <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10 }}>
                <Trash2 size={18} color={accent} strokeWidth={1.9} />
                <Text className="font-vazir-medium" style={{ color: foreground, fontSize: 14 }}>
                  پاک‌سازی حافظه موقت (کش)
                </Text>
              </View>
              <Text className="font-vazir" style={{ color: accent, fontSize: 12 }}>
                {cacheCleared ? 'انجام شد' : 'پاک‌سازی'}
              </Text>
            </Pressable>
          </GlassCard>
        ) : null}
      </ScrollView>
    </View>
  );
}

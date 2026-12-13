import { useQuery } from '@tanstack/react-query';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import {
  ChevronDown,
  FileText,
  Heart,
  ListMusic,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
} from 'lucide-react-native';
import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeColor } from 'heroui-native';
import { useUniwind } from 'uniwind';

import { GlassCard } from '@/components/jadidvand/GlassCard';
import { fetchAudioDetail } from '@/lib/jadidvandApi';
import { formatDuration } from '@/lib/jadidvandTypes';
import { goBackOrReplace } from '@/lib/navigation';
import { usePlayerStore } from '@/lib/playerStore';
import { useUserStore } from '@/lib/userStore';

export default function FullPlayerScreen() {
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

  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const queue = usePlayerStore((s) => s.queue);
  const queueIndex = usePlayerStore((s) => s.queueIndex);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const isLoading = usePlayerStore((s) => s.isLoading);
  const error = usePlayerStore((s) => s.error);
  const position = usePlayerStore((s) => s.position);
  const duration = usePlayerStore((s) => s.duration);
  const continuousPlay = usePlayerStore((s) => s.continuousPlay);
  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause);
  const playNext = usePlayerStore((s) => s.playNext);
  const playPrevious = usePlayerStore((s) => s.playPrevious);
  const seekTo = usePlayerStore((s) => s.seekTo);
  const skipBy = usePlayerStore((s) => s.skipBy);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const toggleContinuousPlay = usePlayerStore((s) => s.toggleContinuousPlay);

  const isFavorite = useUserStore((s) =>
    currentTrack ? s.favoriteAudios.some((a) => a.id === currentTrack.id) : false,
  );
  const toggleFavoriteAudio = useUserStore((s) => s.toggleFavoriteAudio);

  const [panel, setPanel] = useState<'art' | 'queue' | 'lyrics'>('art');
  const [barWidth, setBarWidth] = useState(1);

  const detailQuery = useQuery({
    queryKey: ['audio-detail', currentTrack?.id],
    queryFn: () => fetchAudioDetail(currentTrack!.id),
    enabled: Boolean(currentTrack?.id) && panel === 'lyrics',
  });

  if (!currentTrack) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: background,
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
        }}
      >
        <Text className="font-vazir-medium" style={{ color: muted, fontSize: 15 }}>
          فایلی در حال پخش نیست
        </Text>
        <Pressable
          onPress={() => goBackOrReplace('/(tabs)/(home)')}
          style={{ marginTop: 16, padding: 10 }}
        >
          <Text className="font-vazir-semibold" style={{ color: accent, fontSize: 14 }}>
            بازگشت
          </Text>
        </Pressable>
      </View>
    );
  }

  const progress = duration > 0 ? Math.min(1, Math.max(0, position / duration)) : 0;

  return (
    <View style={{ flex: 1, backgroundColor: background }}>
      {/* Ambient blurred artwork backdrop */}
      <Image
        source={{ uri: currentTrack.thumbnail }}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          opacity: isDark ? 0.28 : 0.14,
        }}
        resizeMode="cover"
        blurRadius={Platform.OS === 'web' ? 36 : 22}
      />
      {Platform.OS !== 'web' ? (
        <BlurView
          intensity={55}
          tint={isDark ? 'dark' : 'light'}
          style={{ position: 'absolute', inset: 0 }}
        />
      ) : null}

      <View
        style={{
          flex: 1,
          paddingTop: insets.top + 12,
          paddingBottom: Math.max(insets.bottom, 20),
          paddingHorizontal: 20,
          justifyContent: 'space-between',
        }}
      >
        {/* Top Bar */}
        <View
          style={{
            flexDirection: 'row-reverse',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Pressable
            onPress={() => goBackOrReplace('/(tabs)/(home)')}
            hitSlop={10}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ChevronDown size={22} color={foreground} strokeWidth={2} />
          </Pressable>

          <Text className="font-vazir-medium" style={{ color: muted, fontSize: 13 }}>
            در حال پخش
          </Text>

          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              toggleFavoriteAudio(currentTrack);
            }}
            hitSlop={10}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Heart
              size={19}
              color={isFavorite ? '#E55353' : foreground}
              fill={isFavorite ? '#E55353' : 'transparent'}
              strokeWidth={1.9}
            />
          </Pressable>
        </View>

        {/* Center Stage: Artwork OR Queue OR Lyrics */}
        <View style={{ flex: 1, justifyContent: 'center', marginVertical: 16 }}>
          {panel === 'art' ? (
            <View style={{ alignItems: 'center' }}>
              <View
                style={{
                  borderRadius: 28,
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 18 },
                  shadowOpacity: isDark ? 0.55 : 0.2,
                  shadowRadius: 28,
                  elevation: 14,
                }}
              >
                <Image
                  source={{ uri: currentTrack.thumbnail }}
                  style={{
                    width: 268,
                    height: 268,
                    borderRadius: 28,
                    backgroundColor: isDark ? '#181A20' : '#E8E4DC',
                  }}
                  resizeMode="cover"
                />
              </View>
            </View>
          ) : panel === 'queue' ? (
            <GlassCard rounded={24} style={{ flex: 1 }} contentClassName="p-3 flex-1">
              <Text
                className="font-vazir-semibold"
                style={{
                  color: foreground,
                  fontSize: 14,
                  textAlign: 'right',
                  marginBottom: 10,
                  paddingHorizontal: 6,
                }}
              >
                لیست پخش ({queue.length})
              </Text>
              <ScrollView showsVerticalScrollIndicator={false}>
                {queue.map((track, idx) => {
                  const active = idx === queueIndex;
                  return (
                    <Pressable
                      key={track.id}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        void playTrack(track, queue);
                      }}
                      style={{
                        flexDirection: 'row-reverse',
                        alignItems: 'center',
                        gap: 10,
                        paddingVertical: 10,
                        paddingHorizontal: 8,
                        borderRadius: 14,
                        backgroundColor: active
                          ? isDark
                            ? 'rgba(212,175,106,0.16)'
                            : 'rgba(154,116,50,0.14)'
                          : 'transparent',
                      }}
                    >
                      <Image
                        source={{ uri: track.thumbnail }}
                        style={{ width: 40, height: 40, borderRadius: 10 }}
                        resizeMode="cover"
                      />
                      <View style={{ flex: 1, alignItems: 'flex-end' }}>
                        <Text
                          numberOfLines={1}
                          className="font-vazir-medium"
                          style={{
                            color: active ? accent : foreground,
                            fontSize: 13,
                            textAlign: 'right',
                          }}
                        >
                          {track.title}
                        </Text>
                        <Text className="font-vazir" style={{ color: muted, fontSize: 11 }}>
                          {track.style || 'مداحی'}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </GlassCard>
          ) : (
            <GlassCard rounded={24} style={{ flex: 1 }} contentClassName="p-4 flex-1">
              <Text
                className="font-vazir-semibold"
                style={{
                  color: foreground,
                  fontSize: 14,
                  textAlign: 'right',
                  marginBottom: 10,
                }}
              >
                متن مداحی
              </Text>
              <ScrollView showsVerticalScrollIndicator={false}>
                {detailQuery.isLoading ? (
                  <ActivityIndicator color={accent} style={{ marginTop: 24 }} />
                ) : detailQuery.data?.lyrics ? (
                  <Text
                    className="font-vazir"
                    style={{
                      color: foreground,
                      fontSize: 14,
                      lineHeight: 28,
                      textAlign: 'right',
                    }}
                  >
                    {detailQuery.data.lyrics}
                  </Text>
                ) : (
                  <Text
                    className="font-vazir"
                    style={{ color: muted, fontSize: 13, textAlign: 'right', marginTop: 12 }}
                  >
                    متنی برای این اثر در پایگاه ثبت نشده است.
                  </Text>
                )}
              </ScrollView>
            </GlassCard>
          )}
        </View>

        {/* Bottom Controls */}
        <View>
          <View style={{ alignItems: 'flex-end', marginBottom: 14 }}>
            <Text
              numberOfLines={2}
              className="font-vazir-bold"
              style={{
                color: foreground,
                fontSize: 18,
                lineHeight: 28,
                textAlign: 'right',
              }}
            >
              {currentTrack.title}
            </Text>
            <Text
              className="font-vazir"
              style={{ color: accent, fontSize: 13, marginTop: 3, textAlign: 'right' }}
            >
              {currentTrack.style ? `${currentTrack.style} • ` : ''}کربلایی محمدرضا جدیدوند
            </Text>
            {error ? (
              <Text
                className="font-vazir"
                style={{ color: danger, fontSize: 12, marginTop: 4, textAlign: 'right' }}
              >
                {error}
              </Text>
            ) : null}
          </View>

          {/* Scrubbable Progress Bar */}
          <Pressable
            onLayout={(e) => setBarWidth(Math.max(1, e.nativeEvent.layout.width))}
            onPress={(e) => {
              if (duration <= 0) return;
              const ratio = Math.min(1, Math.max(0, e.nativeEvent.locationX / barWidth));
              seekTo(ratio * duration);
            }}
            style={{ paddingVertical: 10 }}
          >
            <View
              style={{
                height: 5,
                borderRadius: 999,
                backgroundColor: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.12)',
                overflow: 'hidden',
              }}
            >
              <View
                style={{
                  height: '100%',
                  width: `${progress * 100}%`,
                  backgroundColor: accent,
                  borderRadius: 999,
                }}
              />
            </View>
          </Pressable>

          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              marginBottom: 18,
            }}
          >
            <Text className="font-vazir" style={{ color: muted, fontSize: 12 }}>
              {formatDuration(position)}
            </Text>
            <Text className="font-vazir" style={{ color: muted, fontSize: 12 }}>
              {formatDuration(duration)}
            </Text>
          </View>

          {/* Main Transport Controls */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 20,
            }}
          >
            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                skipBy(-15);
              }}
              hitSlop={10}
              style={{ padding: 8 }}
            >
              <RotateCcw size={21} color={muted} strokeWidth={1.9} />
            </Pressable>

            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                void playPrevious();
              }}
              hitSlop={10}
              style={{ padding: 8 }}
            >
              <SkipBack size={26} color={foreground} strokeWidth={2} />
            </Pressable>

            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                togglePlayPause();
              }}
              style={{
                width: 68,
                height: 68,
                borderRadius: 34,
                backgroundColor: accent,
                alignItems: 'center',
                justifyContent: 'center',
                shadowColor: accent,
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: 0.35,
                shadowRadius: 14,
                elevation: 8,
              }}
            >
              {isLoading ? (
                <ActivityIndicator color="#121214" />
              ) : isPlaying ? (
                <Pause size={28} color="#121214" fill="#121214" strokeWidth={2} />
              ) : (
                <Play size={28} color="#121214" fill="#121214" strokeWidth={2} />
              )}
            </Pressable>

            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                void playNext();
              }}
              hitSlop={10}
              style={{ padding: 8 }}
            >
              <SkipForward size={26} color={foreground} strokeWidth={2} />
            </Pressable>

            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                skipBy(15);
              }}
              hitSlop={10}
              style={{ padding: 8 }}
            >
              <RotateCw size={21} color={muted} strokeWidth={1.9} />
            </Pressable>
          </View>

          {/* Secondary Utility Row */}
          <GlassCard rounded={18}>
            <View
              style={{
                flexDirection: 'row-reverse',
                alignItems: 'center',
                justifyContent: 'space-around',
                paddingVertical: 10,
              }}
            >
              <Pressable
                onPress={() => {
                  void Haptics.selectionAsync();
                  setPanel((p) => (p === 'queue' ? 'art' : 'queue'));
                }}
                style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6 }}
              >
                <ListMusic size={18} color={panel === 'queue' ? accent : muted} strokeWidth={1.9} />
                <Text
                  className="font-vazir-medium"
                  style={{ color: panel === 'queue' ? accent : muted, fontSize: 12 }}
                >
                  لیست پخش
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  void Haptics.selectionAsync();
                  setPanel((p) => (p === 'lyrics' ? 'art' : 'lyrics'));
                }}
                style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6 }}
              >
                <FileText size={18} color={panel === 'lyrics' ? accent : muted} strokeWidth={1.9} />
                <Text
                  className="font-vazir-medium"
                  style={{ color: panel === 'lyrics' ? accent : muted, fontSize: 12 }}
                >
                  متن مداحی
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  void Haptics.selectionAsync();
                  toggleContinuousPlay();
                }}
                style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6 }}
              >
                <Repeat size={18} color={continuousPlay ? accent : muted} strokeWidth={1.9} />
                <Text
                  className="font-vazir-medium"
                  style={{ color: continuousPlay ? accent : muted, fontSize: 12 }}
                >
                  پخش پیوسته
                </Text>
              </Pressable>
            </View>
          </GlassCard>
        </View>
      </View>
    </View>
  );
}

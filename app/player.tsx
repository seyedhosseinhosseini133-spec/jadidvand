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
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeColor } from 'heroui-native';
import { useUniwind } from 'uniwind';

import { GlassCard } from '@/components/jadidvand/GlassCard';
import { ScrubBar } from '@/components/jadidvand/ScrubBar';
import { fetchAudioDetail } from '@/lib/jadidvandApi';
import { formatDuration } from '@/lib/jadidvandTypes';
import { goBackOrReplace } from '@/lib/navigation';
import { usePlayerStore } from '@/lib/playerStore';
import { writeShared } from '@/lib/sharedValue';
import { useUserStore } from '@/lib/userStore';

function AnimatedIconButton({
  onPress,
  children,
  size = 44,
  style,
  active = false,
  activeBg,
}: {
  onPress: () => void;
  children: ReactNode;
  size?: number;
  style?: any;
  active?: boolean;
  activeBg?: string;
}) {
  const scale = useSharedValue(1);
  const aStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => {
        writeShared(scale, () => withSpring(0.9, { damping: 18, stiffness: 260 }));
      }}
      onPressOut={() => {
        writeShared(scale, () => withSpring(1, { damping: 18, stiffness: 260 }));
      }}
    >
      <Animated.View
        style={[
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: active ? activeBg : 'transparent',
          },
          style,
          aStyle,
        ]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
}

export default function FullPlayerScreen() {
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const { theme } = useUniwind();
  const isDark = theme === 'dark';
  const artSize = Math.round(Math.max(200, Math.min(screenWidth - 80, 320, screenHeight * 0.36)));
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
  const shuffle = usePlayerStore((s) => s.shuffle);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);

  const isFavorite = useUserStore((s) =>
    currentTrack ? s.favoriteAudios.some((a) => a.id === currentTrack.id) : false,
  );
  const toggleFavoriteAudio = useUserStore((s) => s.toggleFavoriteAudio);

  const [panel, setPanel] = useState<'art' | 'queue' | 'lyrics'>('art');

  /* Open/close animation: the player card springs up on mount and slides +
     fades away before navigating back, so closing feels smooth. */
  const sheet = useSharedValue(0);
  const closingRef = useRef(false);

  useEffect(() => {
    sheet.value = withSpring(1, { damping: 18, stiffness: 130, mass: 0.85 });
  }, [sheet]);

  const sheetStyle = useAnimatedStyle(() => ({
    opacity: sheet.value,
    transform: [{ translateY: (1 - sheet.value) * 72 }],
  }));

  const closePlayer = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    writeShared(sheet, () =>
      withTiming(
        0,
        { duration: 280, easing: Easing.in(Easing.cubic) },
        (finished) => {
          if (finished) runOnJS(goBackOrReplace)('/(tabs)/(home)');
        },
      ),
    );
  };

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

  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const safePosition = Number.isFinite(position) && position >= 0 ? position : 0;
  const progress = safeDuration > 0 ? Math.min(1, Math.max(0, safePosition / safeDuration)) : 0;

  return (
    <Animated.View style={[{ flex: 1, backgroundColor: background }, sheetStyle]}>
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

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: insets.top + 12,
          paddingBottom: Math.max(insets.bottom, 20),
          paddingHorizontal: 20,
          justifyContent: 'space-between',
        }}
        showsVerticalScrollIndicator={false}
        bounces={false}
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
            onPress={closePlayer}
            hitSlop={10}
            style={({ pressed }) => ({
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: pressed
                ? 'rgba(239, 51, 64, 0.3)'
                : isDark
                  ? 'rgba(255,255,255,0.1)'
                  : 'rgba(0,0,0,0.06)',
              transform: [{ scale: pressed ? 0.92 : 1 }],
              alignItems: 'center',
              justifyContent: 'center',
            })}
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
              color={isFavorite ? '#ef3340' : foreground}
              fill={isFavorite ? '#ef3340' : 'transparent'}
              strokeWidth={1.9}
            />
          </Pressable>
        </View>

        {/* Center Stage: Artwork OR Queue OR Lyrics */}
        <View
          style={{
            flexGrow: 1,
            justifyContent: 'center',
            marginVertical: 16,
            minHeight: panel === 'art' ? artSize + 24 : Math.max(260, Math.min(420, screenHeight * 0.42)),
          }}
        >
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
                    width: artSize,
                    height: artSize,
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
                            ? 'rgba(239,51,64,0.16)'
                            : 'rgba(239,51,64,0.14)'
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

          {/* Scrubbable Progress Bar (tap or drag to seek) */}
          <ScrubBar
            progress={progress}
            position={safePosition}
            duration={safeDuration}
            color={accent}
            trackColor={isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.12)'}
            onSeek={(ratio) => {
              const next = ratio * safeDuration;
              if (Number.isFinite(next)) seekTo(next);
            }}
            style={{ marginTop: 2 }}
          />

          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              marginBottom: 18,
            }}
          >
            <Text className="font-vazir" style={{ color: muted, fontSize: 12 }}>
              {formatDuration(safePosition)}
            </Text>
            <Text className="font-vazir" style={{ color: muted, fontSize: 12 }}>
              {formatDuration(safeDuration)}
            </Text>
          </View>

          {/* Main Transport Controls */}
          <View
            style={{
              borderRadius: 28,
              overflow: 'hidden',
              marginBottom: 20,
            }}
          >
            <BlurView
              intensity={isDark ? 35 : 55}
              tint={isDark ? 'dark' : 'light'}
              style={{
                paddingVertical: 14,
                paddingHorizontal: 14,
                borderRadius: 28,
                borderWidth: 1,
                borderColor: isDark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.06)',
                backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.35)',
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <AnimatedIconButton
                  onPress={() => {
                    void Haptics.selectionAsync();
                    skipBy(-15);
                  }}
                  size={44}
                >
                  <RotateCcw size={21} color={muted} strokeWidth={1.9} />
                </AnimatedIconButton>

                <AnimatedIconButton
                  onPress={() => {
                    void Haptics.selectionAsync();
                    void playPrevious();
                  }}
                  size={48}
                >
                  <SkipBack size={26} color={foreground} strokeWidth={2} />
                </AnimatedIconButton>

                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    togglePlayPause();
                  }}
                  onPressIn={() => {
                    // handled by animated wrapper below via state-less feel
                  }}
                >
                  <Animated.View
                    entering={FadeIn.duration(200)}
                    style={{
                      width: 72,
                      height: 72,
                      borderRadius: 36,
                      backgroundColor: accent,
                      alignItems: 'center',
                      justifyContent: 'center',
                      shadowColor: accent,
                      shadowOffset: { width: 0, height: 8 },
                      shadowOpacity: 0.35,
                      shadowRadius: 16,
                      elevation: 8,
                    }}
                  >
                    {isLoading ? (
                      <ActivityIndicator color="#121214" />
                    ) : isPlaying ? (
                      <Pause size={30} color="#121214" fill="#121214" strokeWidth={2} />
                    ) : (
                      <Play size={30} color="#121214" fill="#121214" strokeWidth={2} />
                    )}
                  </Animated.View>
                </Pressable>

                <AnimatedIconButton
                  onPress={() => {
                    void Haptics.selectionAsync();
                    void playNext();
                  }}
                  size={48}
                >
                  <SkipForward size={26} color={foreground} strokeWidth={2} />
                </AnimatedIconButton>

                <AnimatedIconButton
                  onPress={() => {
                    void Haptics.selectionAsync();
                    skipBy(15);
                  }}
                  size={44}
                >
                  <RotateCw size={21} color={muted} strokeWidth={1.9} />
                </AnimatedIconButton>
              </View>
            </BlurView>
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
                  toggleShuffle();
                }}
                style={{ flex: 1, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 4 }}
              >
                <Shuffle
                  size={18}
                  color={shuffle ? accent : muted}
                  strokeWidth={shuffle ? 2.3 : 1.9}
                />
                <Text
                  className={shuffle ? 'font-vazir-semibold' : 'font-vazir-medium'}
                  style={{ color: shuffle ? accent : muted, fontSize: 11, flexShrink: 1 }}
                >
                  تصادفی
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  void Haptics.selectionAsync();
                  setPanel((p) => (p === 'queue' ? 'art' : 'queue'));
                }}
                style={{ flex: 1, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 4 }}
              >
                <ListMusic size={18} color={panel === 'queue' ? accent : muted} strokeWidth={1.9} />
                <Text
                  className="font-vazir-medium"
                  style={{ color: panel === 'queue' ? accent : muted, fontSize: 11, flexShrink: 1 }}
                >
                  لیست پخش
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  void Haptics.selectionAsync();
                  setPanel((p) => (p === 'lyrics' ? 'art' : 'lyrics'));
                }}
                style={{ flex: 1, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 4 }}
              >
                <FileText size={18} color={panel === 'lyrics' ? accent : muted} strokeWidth={1.9} />
                <Text
                  className="font-vazir-medium"
                  style={{ color: panel === 'lyrics' ? accent : muted, fontSize: 11, flexShrink: 1 }}
                >
                  متن مداحی
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  void Haptics.selectionAsync();
                  toggleContinuousPlay();
                }}
                style={{ flex: 1, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 4 }}
              >
                <Repeat size={18} color={continuousPlay ? accent : muted} strokeWidth={1.9} />
                <Text
                  className="font-vazir-medium"
                  style={{ color: continuousPlay ? accent : muted, fontSize: 11, flexShrink: 1 }}
                >
                  پخش پیوسته
                </Text>
              </Pressable>
            </View>
          </GlassCard>
        </View>
      </ScrollView>
    </Animated.View>
  );
}

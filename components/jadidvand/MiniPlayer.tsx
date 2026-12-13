import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { Pause, Play, SkipForward, X } from 'lucide-react-native';
import { ActivityIndicator, Image, Platform, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeColor } from 'heroui-native';
import { useUniwind } from 'uniwind';

import { usePlayerStore } from '@/lib/playerStore';

export function MiniPlayer() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useUniwind();
  const isDark = theme === 'dark';
  const [accent, foreground, muted] = useThemeColor(['accent', 'foreground', 'muted']);

  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const isLoading = usePlayerStore((s) => s.isLoading);
  const position = usePlayerStore((s) => s.position);
  const duration = usePlayerStore((s) => s.duration);
  const queueLength = usePlayerStore((s) => s.queue.length);
  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause);
  const playNext = usePlayerStore((s) => s.playNext);
  const stopAndClear = usePlayerStore((s) => s.stopAndClear);

  if (!currentTrack) return null;

  const progress = duration > 0 ? Math.min(1, Math.max(0, position / duration)) : 0;
  const bottomOffset = Math.max(insets.bottom, 10) + 74;

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: 14,
        right: 14,
        bottom: bottomOffset,
        zIndex: 40,
      }}
    >
      <View
        style={{
          borderRadius: 20,
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: isDark ? 0.5 : 0.16,
          shadowRadius: 20,
          elevation: 10,
        }}
      >
        <View
          style={{
            borderRadius: 20,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: isDark ? 'rgba(212, 175, 106, 0.28)' : 'rgba(154, 116, 50, 0.25)',
            backgroundColor:
              Platform.OS === 'web'
                ? isDark
                  ? 'rgba(20, 22, 27, 0.92)'
                  : 'rgba(255, 255, 255, 0.94)'
                : 'transparent',
          }}
        >
          {Platform.OS !== 'web' ? (
            <BlurView
              intensity={42}
              tint={isDark ? 'dark' : 'light'}
              style={{ position: 'absolute', inset: 0 }}
            />
          ) : null}

          {/* Progress hairline */}
          <View
            style={{
              height: 2.5,
              width: '100%',
              backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
            }}
          >
            <View
              style={{
                height: '100%',
                width: `${progress * 100}%`,
                backgroundColor: accent,
              }}
            />
          </View>

          <Pressable
            onPress={() => router.push('/player')}
            style={{
              flexDirection: 'row-reverse',
              alignItems: 'center',
              paddingHorizontal: 12,
              paddingVertical: 10,
              gap: 10,
              backgroundColor:
                Platform.OS === 'web'
                  ? 'transparent'
                  : isDark
                    ? 'rgba(18, 20, 25, 0.72)'
                    : 'rgba(255, 255, 255, 0.78)',
            }}
          >
            <Image
              source={{ uri: currentTrack.thumbnail }}
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                backgroundColor: isDark ? '#1A1C22' : '#E8E4DC',
              }}
              resizeMode="cover"
            />

            <View style={{ flex: 1, alignItems: 'flex-end' }}>
              <Text
                numberOfLines={1}
                className="font-vazir-semibold"
                style={{ color: foreground, fontSize: 13, textAlign: 'right' }}
              >
                {currentTrack.title}
              </Text>
              <Text
                numberOfLines={1}
                className="font-vazir"
                style={{ color: muted, fontSize: 11, marginTop: 1, textAlign: 'right' }}
              >
                {currentTrack.style || 'کربلایی محمدرضا جدیدوند'}
              </Text>
            </View>

            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 4 }}>
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  void Haptics.selectionAsync();
                  togglePlayPause();
                }}
                hitSlop={8}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: accent,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color="#121214" />
                ) : isPlaying ? (
                  <Pause size={16} color="#121214" fill="#121214" strokeWidth={2} />
                ) : (
                  <Play size={16} color="#121214" fill="#121214" strokeWidth={2} />
                )}
              </Pressable>

              {queueLength > 1 ? (
                <Pressable
                  onPress={(e) => {
                    e.stopPropagation();
                    void Haptics.selectionAsync();
                    void playNext();
                  }}
                  hitSlop={8}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <SkipForward size={17} color={foreground} strokeWidth={1.9} />
                </Pressable>
              ) : null}

              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  void Haptics.selectionAsync();
                  stopAndClear();
                }}
                hitSlop={8}
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={16} color={muted} strokeWidth={1.9} />
              </Pressable>
            </View>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

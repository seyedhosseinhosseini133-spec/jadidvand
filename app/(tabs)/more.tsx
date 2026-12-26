import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Camera, ChevronLeft, Clock, Globe, Heart, Moon, Phone, Repeat, Sun, Trash2, User } from 'lucide-react-native';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeInDown, interpolateColor, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeColor } from 'heroui-native';
import { useUniwind } from 'uniwind';

import { AudioRow } from '@/components/jadidvand/AudioRow';
import { GlassCard } from '@/components/jadidvand/GlassCard';
import { RedSwitch } from '@/components/jadidvand/RedSwitch';
import { EmptyStateView } from '@/components/jadidvand/StateViews';
import { VideoCard } from '@/components/jadidvand/VideoCard';
import { clearApiCache, fetchBio } from '@/lib/jadidvandApi';
import { toPersianDigits } from '@/lib/jadidvandTypes';
import { usePlayerStore } from '@/lib/playerStore';
import { writeShared } from '@/lib/sharedValue';
import { useUiStore } from '@/lib/uiStore';
import { useUserStore } from '@/lib/userStore';

type SectionTab = 'favorites' | 'history' | 'settings' | 'about';

const RED = '#ef3340';

function openUrl(url: string) {
  void Haptics.selectionAsync();
  void Linking.openURL(url);
}

/** Animated pill for the section switcher — springs between gray and red. */
function SectionPill({
  label,
  active,
  isDark,
  onPress,
}: {
  label: string;
  active: boolean;
  isDark: boolean;
  onPress: () => void;
}) {
  const focus = useSharedValue(active ? 1 : 0);
  const press = useSharedValue(1);

  /* Spring the pill between idle gray and active red whenever the tab changes. */
  useEffect(() => {
    focus.value = withSpring(active ? 1 : 0, { damping: 15, stiffness: 220, mass: 0.6 });
  }, [active, focus]);

  const idleBg = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
  const idleBorder = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)';
  const idleText = isDark ? '#D4D6D9' : '#3A3A3E';

  const aStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(focus.value, [0, 1], [idleBg, RED]),
    borderColor: interpolateColor(focus.value, [0, 1], [idleBorder, 'rgba(255,120,130,0.9)']),
    transform: [{ scale: press.value * (0.97 + focus.value * 0.03) }],
  }));

  const textStyle = useAnimatedStyle(() => ({
    color: interpolateColor(focus.value, [0, 1], [idleText, '#FFFFFF']),
  }));

  return (
    <Pressable
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      onPressIn={() => {
        writeShared(press, () => withSpring(0.94, { damping: 14, stiffness: 340 }));
      }}
      onPressOut={() => {
        writeShared(press, () => withSpring(1, { damping: 11, stiffness: 260 }));
      }}
    >
      <Animated.View
        style={[
          {
            paddingHorizontal: 15,
            paddingVertical: 9,
            borderRadius: 999,
            borderWidth: 1,
            overflow: 'hidden',
          },
          aStyle,
        ]}
      >
        <Animated.Text
          numberOfLines={1}
          className={active ? 'font-vazir-bold' : 'font-vazir-medium'}
          style={[{ fontSize: 12.5 }, textStyle]}
        >
          {label}
        </Animated.Text>
      </Animated.View>
    </Pressable>
  );
}

/** Rounded red-tinted icon chip used by the settings rows. */
function RowIcon({ children }: { children: ReactNode }) {
  return (
    <View
      style={{
        width: 34,
        height: 34,
        borderRadius: 11,
        backgroundColor: 'rgba(239, 51, 64, 0.14)',
        borderWidth: 1,
        borderColor: 'rgba(239, 51, 64, 0.32)',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {children}
    </View>
  );
}

/** Web helper: read a Blob/File into a data URL (null on failure). */
function readAsDataUrl(file: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    if (typeof FileReader === 'undefined') {
      resolve(null);
      return;
    }
    const reader = new FileReader();
    reader.addEventListener('load', () => {
      resolve(typeof reader.result === 'string' ? reader.result : null);
    });
    reader.addEventListener('error', () => resolve(null));
    reader.readAsDataURL(file);
  });
}

/**
 * Web helper: decode the picked image, center-crop it to a square and export
 * a ≤512px JPEG data URL. Compact enough for AsyncStorage and it survives a
 * page reload (unlike a blob: URL). Returns null if decoding fails.
 */
async function fileToSquareDataUrl(asset: ImagePicker.ImagePickerAsset): Promise<string | null> {
  try {
    let blob: Blob | null = asset.file ?? null;
    if (!blob) {
      const resp = await fetch(asset.uri);
      blob = await resp.blob();
    }
    const objectUrl = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const node = document.createElement('img');
        node.addEventListener('load', () => resolve(node));
        node.addEventListener('error', () => reject(new Error('image decode failed')));
        node.src = objectUrl;
      });
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      if (side <= 0) return null;
      const out = Math.min(512, side);
      const canvas = document.createElement('canvas');
      canvas.width = out;
      canvas.height = out;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(
        img,
        (img.naturalWidth - side) / 2,
        (img.naturalHeight - side) / 2,
        side,
        side,
        0,
        0,
        out,
        out,
      );
      return canvas.toDataURL('image/jpeg', 0.85);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return null;
  }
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

  const [activeSection, setActiveSection] = useState<SectionTab>('favorites');
  const [cacheCleared, setCacheCleared] = useState(false);

  const themeMode = useUserStore((s) => s.themeMode);
  const setThemeMode = useUserStore((s) => s.setThemeMode);
  const favoriteAudios = useUserStore((s) => s.favoriteAudios);
  const favoriteVideos = useUserStore((s) => s.favoriteVideos);
  const history = useUserStore((s) => s.history);
  const clearHistory = useUserStore((s) => s.clearHistory);
  const profileName = useUserStore((s) => s.profileName);
  const setProfileName = useUserStore((s) => s.setProfileName);
  const profileAvatar = useUserStore((s) => s.profileAvatar);
  const setProfileAvatar = useUserStore((s) => s.setProfileAvatar);
  const clearProfileAvatar = useUserStore((s) => s.clearProfileAvatar);
  const showToast = useUiStore((s) => s.showToast);

  /* null = show the persisted name; a string = whatever the user is typing.
     The raw draft is bound to the input (never trimmed) so spaces can be typed. */
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [nameSaved, setNameSaved] = useState(false);
  const displayName = nameDraft ?? profileName;

  const params = useLocalSearchParams<{ section?: string }>();
  /* Deep link (?section=settings) opens the settings tab with the profile card. */
  useFocusEffect(
    useCallback(() => {
      if (params.section === 'settings') {
        setActiveSection('settings');
        router.setParams({ section: undefined });
      }
    }, [params.section, router]),
  );

  const handleSaveName = () => {
    const clean = displayName.trim();
    if (!clean) return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setProfileName(clean);
    setNameDraft(clean);
    setNameSaved(true);
    setTimeout(() => setNameSaved(false), 2200);
  };

  /* Pick a profile photo.
     - web: no permission needed; the file is decoded, center-cropped to a
       square and exported as a compact JPEG data URL so it survives reloads
       and fits AsyncStorage (a raw blob: URL dies on reload, a full-size data
       URL can blow the storage quota).
     - native: media-library permission first, then the system picker. */
  const pickAvatar = async () => {
    void Haptics.selectionAsync();
    try {
      if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          showToast(
            perm.canAskAgain
              ? 'برای انتخاب عکس، اجازه دسترسی به گالری لازم است.'
              : 'دسترسی به گالری در تنظیمات گوشی مسدود است؛ ابتدا مجوز بدهید.',
          );
          return;
        }
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: Platform.OS !== 'web',
        aspect: [1, 1],
        quality: 0.85,
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      let uri = asset.uri;
      if (Platform.OS === 'web') {
        const square = await fileToSquareDataUrl(asset);
        const raw = square ?? (asset.file ? await readAsDataUrl(asset.file) : null);
        uri = raw ?? asset.uri;
      }
      setProfileAvatar(uri);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showToast('عکس پروفایل ذخیره شد ✓');
    } catch {
      showToast('انتخاب عکس ممکن نشد؛ دوباره تلاش کنید.');
    }
  };

  const hasMiniPlayer = usePlayerStore((s) => Boolean(s.currentTrack));
  const continuousPlay = usePlayerStore((s) => s.continuousPlay);
  const toggleContinuousPlay = usePlayerStore((s) => s.toggleContinuousPlay);

  const bioQuery = useQuery({
    queryKey: ['bio'],
    queryFn: fetchBio,
  });

  const bottomPadding = Math.max(insets.bottom, 16) + (hasMiniPlayer ? 176 : 112);
  const sectionKey = activeSection;

  const SECTIONS: { key: SectionTab; label: string }[] = [
    { key: 'favorites', label: `نشان‌شده‌ها (${toPersianDigits(favoriteAudios.length + favoriteVideos.length)})` },
    { key: 'history', label: `تاریخچه (${toPersianDigits(history.length)})` },
    { key: 'settings', label: 'تنظیمات' },
    { key: 'about', label: 'درباره ما' },
  ];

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
        {/* Page title with a red accent bar */}
        <Animated.View entering={FadeInDown.duration(420)} style={{ alignItems: 'flex-end', marginBottom: 14 }}>
          <Text className="font-vazir-bold" style={{ color: foreground, fontSize: 22 }}>
            بیشتر
          </Text>
          <View
            style={{
              width: 52,
              height: 4,
              borderRadius: 2,
              marginTop: 7,
              backgroundColor: RED,
              shadowColor: RED,
              shadowOffset: { width: 0, height: 0 },
              shadowOpacity: 0.7,
              shadowRadius: 8,
            }}
          />
        </Animated.View>

        {/* Identity Hero Card */}
        <Animated.View entering={FadeInDown.delay(60).duration(440)}>
          <GlassCard rounded={24} elevated contentClassName="p-4">
            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 14 }}>
              <Image
                source={{
                  uri: bioQuery.data?.avatar || 'https://jadidvand.ir/media/images/1111.jpg',
                }}
                style={{
                  width: 62,
                  height: 62,
                  borderRadius: 31,
                  borderWidth: 2,
                  borderColor: RED,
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
                <View
                  style={{
                    flexDirection: 'row-reverse',
                    alignItems: 'center',
                    gap: 6,
                    marginTop: 7,
                    backgroundColor: 'rgba(239,51,64,0.12)',
                    borderWidth: 1,
                    borderColor: 'rgba(239,51,64,0.3)',
                    borderRadius: 999,
                    paddingHorizontal: 9,
                    paddingVertical: 3,
                  }}
                >
                  <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: RED }} />
                  <Text className="font-vazir-medium" style={{ color: accent, fontSize: 10.5 }}>
                    jadidvand.ir
                  </Text>
                </View>
              </View>
            </View>
          </GlassCard>
        </Animated.View>

        {/* Section Switcher */}
        <Animated.View entering={FadeInDown.delay(120).duration(440)}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, marginTop: 16, marginBottom: 16 }}
          >
            {SECTIONS.map((tab) => (
              <SectionPill
                key={tab.key}
                label={tab.label}
                active={activeSection === tab.key}
                isDark={isDark}
                onPress={() => setActiveSection(tab.key)}
              />
            ))}
          </ScrollView>
        </Animated.View>

        {/* Favorites */}
        {activeSection === 'favorites' ? (
          <Animated.View key={sectionKey} entering={FadeInDown.duration(380)} style={{ gap: 14 }}>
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
                      <Heart size={16} color={RED} fill={RED} strokeWidth={2} />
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
          </Animated.View>
        ) : null}

        {/* History */}
        {activeSection === 'history' ? (
          <Animated.View key={sectionKey} entering={FadeInDown.duration(380)} style={{ gap: 10 }}>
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
                    <Clock size={16} color={RED} strokeWidth={2} />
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
          </Animated.View>
        ) : null}

        {/* Settings */}
        {activeSection === 'settings' ? (
          <Animated.View key={sectionKey} entering={FadeInDown.duration(380)} style={{ gap: 14 }}>
            {/* Profile — name + photo used for likes & comments */}
            <GlassCard rounded={22} elevated contentClassName="p-4">
              <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 13 }}>
                {/* Avatar with photo picker */}
                <Pressable onPress={pickAvatar} hitSlop={8}>
                  <View
                    style={{
                      width: 62,
                      height: 62,
                      borderRadius: 31,
                      backgroundColor: 'rgba(239, 51, 64, 0.14)',
                      borderWidth: 2,
                      borderColor: profileAvatar ? RED : 'rgba(239, 51, 64, 0.45)',
                      alignItems: 'center',
                      justifyContent: 'center',
                      overflow: 'hidden',
                    }}
                  >
                    {profileAvatar ? (
                      <Image
                        source={{ uri: profileAvatar }}
                        style={{ width: 62, height: 62, borderRadius: 31 }}
                        resizeMode="cover"
                      />
                    ) : displayName ? (
                      <Text className="font-vazir-bold" style={{ color: accent, fontSize: 22 }}>
                        {displayName.trim().charAt(0)}
                      </Text>
                    ) : (
                      <User size={26} color={accent} strokeWidth={1.9} />
                    )}
                    {/* Camera badge */}
                    <View
                      style={{
                        position: 'absolute',
                        bottom: -1,
                        right: -1,
                        width: 22,
                        height: 22,
                        borderRadius: 11,
                        backgroundColor: RED,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderWidth: 2,
                        borderColor: isDark ? '#16171A' : '#FFFFFF',
                      }}
                    >
                      <Camera size={11} color="#FFFFFF" strokeWidth={2.4} />
                    </View>
                  </View>
                </Pressable>

                <View style={{ flex: 1, alignItems: 'flex-end', gap: 3 }}>
                  <Text
                    className="font-vazir-bold"
                    style={{ color: foreground, fontSize: 15, textAlign: 'right' }}
                  >
                    پروفایل
                  </Text>
                  <Text
                    className="font-vazir"
                    style={{ color: muted, fontSize: 11.5, textAlign: 'right' }}
                  >
                    {displayName.trim()
                      ? `با نام «${displayName.trim()}» شناخته می‌شوید`
                      : 'برای لایک و کامنت ابتدا اسم خود را ثبت کنید'}
                  </Text>
                  <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8 }}>
                    <Pressable onPress={pickAvatar} hitSlop={6}>
                      <Text className="font-vazir-medium" style={{ color: accent, fontSize: 11.5 }}>
                        {profileAvatar ? 'تغییر عکس' : 'انتخاب عکس پروفایل'}
                      </Text>
                    </Pressable>
                    {profileAvatar ? (
                      <Pressable onPress={clearProfileAvatar} hitSlop={6}>
                        <Text className="font-vazir" style={{ color: muted, fontSize: 11.5 }}>
                          حذف عکس
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              </View>

              <View style={{ flexDirection: 'row-reverse', gap: 8, marginTop: 14 }}>
                <TextInput
                  value={displayName}
                  onChangeText={(v) => {
                    setNameDraft(v);
                    setNameSaved(false);
                  }}
                  placeholder="مثلاً محمد رضا"
                  placeholderTextColor={muted}
                  maxLength={40}
                  className="font-vazir"
                  style={{
                    flex: 1,
                    color: foreground,
                    fontSize: 13.5,
                    textAlign: 'right',
                    backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)',
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: displayName.trim()
                      ? 'rgba(239, 51, 64, 0.45)'
                      : isDark
                        ? 'rgba(255,255,255,0.12)'
                        : 'rgba(0,0,0,0.1)',
                    paddingHorizontal: 14,
                    paddingVertical: 11,
                  }}
                />
                <Pressable
                  onPress={handleSaveName}
                  disabled={!displayName.trim()}
                  style={({ pressed }) => ({
                    paddingHorizontal: 16,
                    borderRadius: 14,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: nameSaved ? '#2FA46B' : RED,
                    opacity: !displayName.trim() ? 0.5 : pressed ? 0.85 : 1,
                  })}
                >
                  <Text
                    className="font-vazir-semibold"
                    style={{ color: '#FFFFFF', fontSize: 12.5 }}
                  >
                    {nameSaved ? 'ذخیره شد ✓' : 'ذخیره'}
                  </Text>
                </Pressable>
              </View>
            </GlassCard>

            {/* Preferences */}
            <GlassCard rounded={22} contentClassName="p-2">
              <View
                style={{
                  flexDirection: 'row-reverse',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingVertical: 12,
                  paddingHorizontal: 10,
                }}
              >
                <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10 }}>
                  <RowIcon>
                    {themeMode === 'dark' ? (
                      <Moon size={17} color={RED} strokeWidth={2} />
                    ) : (
                      <Sun size={17} color={RED} strokeWidth={2} />
                    )}
                  </RowIcon>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text className="font-vazir-medium" style={{ color: foreground, fontSize: 14 }}>
                      حالت تاریک
                    </Text>
                    <Text className="font-vazir" style={{ color: muted, fontSize: 10.5 }}>
                      قرمز · طوسی · مشکی
                    </Text>
                  </View>
                </View>
                <RedSwitch
                  accessibilityLabel="حالت تاریک"
                  value={themeMode === 'dark'}
                  onValueChange={(val) => {
                    void Haptics.selectionAsync();
                    setThemeMode(val ? 'dark' : 'light');
                  }}
                />
              </View>

              <View
                style={{
                  flexDirection: 'row-reverse',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingVertical: 12,
                  paddingHorizontal: 10,
                  borderTopWidth: 1,
                  borderTopColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)',
                }}
              >
                <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10 }}>
                  <RowIcon>
                    <Repeat size={17} color={RED} strokeWidth={2} />
                  </RowIcon>
                  <Text className="font-vazir-medium" style={{ color: foreground, fontSize: 14 }}>
                    پخش پیوسته لیست
                  </Text>
                </View>
                <RedSwitch
                  accessibilityLabel="پخش پیوسته لیست"
                  value={continuousPlay}
                  onValueChange={() => {
                    void Haptics.selectionAsync();
                    toggleContinuousPlay();
                  }}
                />
              </View>

              <Pressable
                onPress={async () => {
                  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  await clearApiCache();
                  setCacheCleared(true);
                  setTimeout(() => setCacheCleared(false), 2500);
                }}
                style={({ pressed }) => ({
                  flexDirection: 'row-reverse',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingVertical: 12,
                  paddingHorizontal: 10,
                  borderTopWidth: 1,
                  borderTopColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)',
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10 }}>
                  <RowIcon>
                    <Trash2 size={17} color={RED} strokeWidth={2} />
                  </RowIcon>
                  <Text className="font-vazir-medium" style={{ color: foreground, fontSize: 14 }}>
                    پاک‌سازی حافظه موقت (کش)
                  </Text>
                </View>
                <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 4 }}>
                  <Text className="font-vazir" style={{ color: cacheCleared ? '#2FA46B' : accent, fontSize: 12 }}>
                    {cacheCleared ? 'انجام شد ✓' : 'پاک‌سازی'}
                  </Text>
                  <ChevronLeft size={14} color={muted} strokeWidth={2} />
                </View>
              </Pressable>
            </GlassCard>

            {/* Official links live quietly at the bottom of settings */}
            <GlassCard rounded={22} contentClassName="p-2">
              <Pressable
                onPress={() => openUrl('https://jadidvand.ir/')}
                style={({ pressed }) => ({
                  flexDirection: 'row-reverse',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingVertical: 12,
                  paddingHorizontal: 10,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10 }}>
                  <RowIcon>
                    <Heart size={16} color={RED} fill={RED} strokeWidth={2} />
                  </RowIcon>
                  <Text className="font-vazir-medium" style={{ color: foreground, fontSize: 14 }}>
                    وب‌سایت رسمی جدیدوند
                  </Text>
                </View>
                <ChevronLeft size={16} color={muted} strokeWidth={2} />
              </Pressable>
            </GlassCard>
          </Animated.View>
        ) : null}

        {/* About us */}
        {activeSection === 'about' ? (
          <Animated.View key={sectionKey} entering={FadeInDown.duration(380)} style={{ gap: 14 }}>
            {/* Website — first, as requested */}
            <GlassCard rounded={22} contentClassName="p-2">
              <Pressable
                onPress={() => openUrl('https://seyedhosseinhosseini133-spec.github.io/seyed-portfolio/')}
                style={({ pressed }) => ({
                  flexDirection: 'row-reverse',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingVertical: 12,
                  paddingHorizontal: 10,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10 }}>
                  <RowIcon>
                    <Globe size={17} color={RED} strokeWidth={2} />
                  </RowIcon>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text className="font-vazir-medium" style={{ color: foreground, fontSize: 14 }}>
                      وب‌سایت رسمی من
                    </Text>
                    <Text className="font-vazir" style={{ color: muted, fontSize: 10.5 }}>
                      seyed-portfolio
                    </Text>
                  </View>
                </View>
                <ChevronLeft size={16} color={muted} strokeWidth={2} />
              </Pressable>
            </GlassCard>

            {/* About me */}
            <Animated.View entering={FadeInDown.delay(70).duration(400)}>
              <GlassCard rounded={24} elevated contentClassName="p-4">
                <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  <RowIcon>
                    <User size={17} color={RED} strokeWidth={2} />
                  </RowIcon>
                  <Text className="font-vazir-bold" style={{ color: foreground, fontSize: 15 }}>
                    درباره من
                  </Text>
                </View>
                <Text
                  className="font-vazir"
                  style={{ color: foreground, fontSize: 13, lineHeight: 24, textAlign: 'right', opacity: 0.9 }}
                >
                  سلام! من سید حسین حسینی هستم و این برنامه را به تنهایی طراحی و برنامه‌نویسی کرده‌ام؛ از
                  صفر تا صد، همه‌چیز کار خودم بوده است. این اپلیکیشن برای آرشیو مداحی‌ها و صوت‌های
                  کربلایی محمدرضا جدیدوند ساخته شده تا هواداران بتوانند به‌راحتی به همه آثار دسترسی
                  داشته باشند.
                </Text>
                <Text
                  className="font-vazir"
                  style={{ color: accent, fontSize: 13, lineHeight: 24, textAlign: 'right', marginTop: 10 }}
                >
                  امیدوارم این برنامه مورد پسندتان واقع شود. اگر پیشنهاد یا انتقادی دارید، حتماً از طریق
                  وب‌سایت با من در میان بگذارید. 🙏
                </Text>
              </GlassCard>
            </Animated.View>

            {/* Contact — my phone number */}
            <Animated.View entering={FadeInDown.delay(140).duration(400)}>
              <GlassCard rounded={22} contentClassName="p-2">
                <Pressable
                  onPress={() => openUrl('tel:09335307870')}
                  style={({ pressed }) => ({
                    flexDirection: 'row-reverse',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingVertical: 12,
                    paddingHorizontal: 10,
                    opacity: pressed ? 0.7 : 1,
                  })}
                >
                  <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10 }}>
                    <RowIcon>
                      <Phone size={17} color={RED} strokeWidth={2} />
                    </RowIcon>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text className="font-vazir-medium" style={{ color: foreground, fontSize: 14 }}>
                        تماس با من
                      </Text>
                      <Text className="font-vazir" style={{ color: accent, fontSize: 12, marginTop: 2 }}>
                        {toPersianDigits('09335307870')}
                      </Text>
                    </View>
                  </View>
                  <ChevronLeft size={16} color={muted} strokeWidth={2} />
                </Pressable>
              </GlassCard>
            </Animated.View>

            {/* Version footer */}
            <Animated.View entering={FadeInDown.delay(210).duration(400)} style={{ alignItems: 'center', marginTop: 4 }}>
              <View
                style={{
                  flexDirection: 'row-reverse',
                  alignItems: 'center',
                  gap: 6,
                  backgroundColor: 'rgba(239,51,64,0.12)',
                  borderWidth: 1,
                  borderColor: 'rgba(239,51,64,0.3)',
                  borderRadius: 999,
                  paddingHorizontal: 12,
                  paddingVertical: 5,
                }}
              >
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: RED }} />
                <Text className="font-vazir-medium" style={{ color: accent, fontSize: 11 }}>
                  جدیدوند · ساخته‌شده با ❤️ توسط سید حسین حسینی
                </Text>
              </View>
            </Animated.View>
          </Animated.View>
        ) : null}
      </ScrollView>
    </View>
  );
}

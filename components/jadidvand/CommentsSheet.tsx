import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { Heart, MessageCircle, Send, Trash2, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  FadeOutRight,
  SlideInDown,
  SlideOutDown,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeColor } from 'heroui-native';
import { useUniwind } from 'uniwind';

import { toPersianDigits } from '@/lib/jadidvandTypes';
import { useSocialStore, type VideoComment } from '@/lib/socialStore';
import { writeShared } from '@/lib/sharedValue';
import { useUiStore } from '@/lib/uiStore';
import { PROFILE_GATE_MESSAGE, useUserStore } from '@/lib/userStore';

function timeAgo(ts: number): string {
  const diff = Math.max(0, Date.now() - ts);
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'همین حالا';
  if (minutes < 60) return `${toPersianDigits(minutes)} دقیقه پیش`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${toPersianDigits(hours)} ساعت پیش`;
  const days = Math.floor(hours / 24);
  return `${toPersianDigits(days)} روز پیش`;
}

/* Mini hearts that drift up from the like pill when a comment is liked. */
const COMMENT_LIKE_HEARTS = [
  { id: 'c1', delay: 0, dx: -7, rise: 34, size: 12, rotate: -20, color: '#ff4654' },
  { id: 'c2', delay: 0.14, dx: 6, rise: 40, size: 10, rotate: 16, color: '#ff8a95' },
  { id: 'c3', delay: 0.28, dx: 0, rise: 30, size: 13, rotate: -6, color: '#ff6b76' },
] as const;

function CommentLikeHeart({
  progress,
  delay,
  dx,
  rise,
  size,
  rotate,
  color,
}: {
  progress: SharedValue<number>;
  delay: number;
  dx: number;
  rise: number;
  size: number;
  rotate: number;
  color: string;
}) {
  const style = useAnimatedStyle(() => {
    const span = 1 - delay;
    const p = Math.min(1, Math.max(0, (progress.value - delay) / span));
    const fadeIn = Math.min(1, p * 8);
    const fadeOut = p > 0.62 ? Math.max(0, (1 - p) / 0.38) : 1;
    return {
      opacity: fadeIn * fadeOut,
      transform: [
        { translateX: dx + 6 * Math.sin(p * Math.PI * 2) },
        { translateY: -rise * p },
        { scale: 0.5 + Math.sin(p * Math.PI) * 0.55 },
        { rotate: `${rotate * p}deg` },
      ],
    };
  }, [delay, dx, rise, rotate]);

  return (
    <Animated.View style={[{ position: 'absolute', bottom: 2 }, style]}>
      <Heart size={size} color={color} fill={color} strokeWidth={1.5} />
    </Animated.View>
  );
}

function CommentRow({
  comment,
  videoId,
  index,
}: {
  comment: VideoComment;
  videoId: number;
  index: number;
}) {
  const { theme } = useUniwind();
  const isDark = theme === 'dark';
  const [foreground, muted, accent] = useThemeColor(['foreground', 'muted', 'accent']);
  const toggleCommentLike = useSocialStore((s) => s.toggleCommentLike);
  const removeComment = useSocialStore((s) => s.removeComment);
  const profileName = useUserStore((s) => s.profileName);
  const profileAvatar = useUserStore((s) => s.profileAvatar);
  const showToast = useUiStore((s) => s.showToast);

  const pop = useSharedValue(1);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const press = useSharedValue(1);
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }));

  /* Like-burst timeline: 0 = idle, otherwise runs 0 → 1 over 900ms. */
  const [burst, setBurst] = useState(0);
  const burstProgress = useSharedValue(0);
  useEffect(() => {
    if (burst === 0) return;
    burstProgress.value = 0;
    burstProgress.value = withDelay(20, withTiming(1, { duration: 900, easing: Easing.linear }));
  }, [burst, burstProgress]);

  const handleLike = () => {
    if (!profileName.trim()) {
      showToast(PROFILE_GATE_MESSAGE);
      return;
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    writeShared(pop, () =>
      withSequence(withSpring(1.45, { damping: 9, stiffness: 340 }), withSpring(1)),
    );
    if (!comment.liked) setBurst((b) => b + 1);
    toggleCommentLike(videoId, comment.id);
  };

  const author = comment.author?.trim() || 'شما';
  const firstLetter = author.charAt(0);
  const delay = Math.min(index, 8) * 55;

  /* Subtle bubble background — glassy in dark, clean in light. */
  const bubbleBg = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.035)';
  const bubbleBorder = isDark ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.07)';

  return (
    <Animated.View
      entering={FadeInDown.delay(delay).duration(420)}
      exiting={FadeOutRight.duration(220)}
      style={{
        flexDirection: 'row-reverse',
        gap: 10,
        alignItems: 'flex-start',
      }}
    >
      {/* Avatar — photo if set, gradient initial otherwise */}
      <Animated.View entering={FadeIn.delay(delay + 90).duration(400)}>
        <View
          style={{
            width: 38,
            height: 38,
            borderRadius: 19,
            backgroundColor: 'rgba(239, 51, 64, 0.16)',
            borderWidth: 1.5,
            borderColor: comment.liked ? '#ef3340' : 'rgba(239, 51, 64, 0.45)',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
          }}
        >
          {profileAvatar && comment.author === profileName ? (
            <Image
              source={{ uri: profileAvatar }}
              style={{ width: 35, height: 35, borderRadius: 17.5 }}
              resizeMode="cover"
            />
          ) : (
            <Text className="font-vazir-bold" style={{ color: accent, fontSize: 15 }}>
              {firstLetter}
            </Text>
          )}
        </View>
      </Animated.View>

      {/* Bubble card — rounded glass with a red accent edge on the right */}
      <Animated.View
        entering={FadeInDown.delay(delay + 40).duration(440)}
        style={[
          {
            flex: 1,
            alignItems: 'flex-end',
            gap: 7,
            backgroundColor: bubbleBg,
            borderWidth: 1,
            borderColor: bubbleBorder,
            borderTopRightRadius: 5,
            borderRadius: 16,
            paddingHorizontal: 13,
            paddingVertical: 11,
            overflow: 'hidden',
            /* Red accent stripe hugging the right edge (RTL start). */
            borderRightWidth: 3,
            borderRightColor: comment.liked ? '#ef3340' : 'rgba(239, 51, 64, 0.55)',
          },
          pressStyle,
        ]}
      >
        {/* Author row */}
        <View
          style={{
            flexDirection: 'row-reverse',
            alignItems: 'center',
            gap: 8,
            width: '100%',
            justifyContent: 'space-between',
          }}
        >
          <View
            style={{
              flexDirection: 'row-reverse',
              alignItems: 'center',
              gap: 6,
              backgroundColor: 'rgba(239, 51, 64, 0.12)',
              borderWidth: 1,
              borderColor: 'rgba(239, 51, 64, 0.28)',
              borderRadius: 999,
              paddingHorizontal: 9,
              paddingVertical: 2,
            }}
          >
            <View style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: '#ef3340' }} />
            <Text className="font-vazir-semibold" style={{ color: foreground, fontSize: 12 }}>
              {author}
            </Text>
          </View>
          <Text className="font-vazir" style={{ color: muted, fontSize: 10.5 }}>
            {timeAgo(comment.createdAt)}
          </Text>
        </View>

        {/* Comment text */}
        <Text
          className="font-vazir"
          style={{
            color: foreground,
            fontSize: 13.5,
            lineHeight: 24,
            textAlign: 'right',
            width: '100%',
          }}
        >
          {comment.text}
        </Text>

        {/* Actions */}
        <View
          style={{
            flexDirection: 'row-reverse',
            alignItems: 'center',
            gap: 8,
            marginTop: 2,
          }}
        >
          <Pressable
            onPress={handleLike}
            onPressIn={() => {
              writeShared(press, () => withSpring(0.93, { damping: 14, stiffness: 360 }));
            }}
            onPressOut={() => {
              writeShared(press, () => withSpring(1, { damping: 11, stiffness: 260 }));
            }}
            hitSlop={8}
          >
            <Animated.View
              style={[
                {
                  flexDirection: 'row-reverse',
                  alignItems: 'center',
                  gap: 5,
                  paddingHorizontal: 11,
                  paddingVertical: 4.5,
                  borderRadius: 999,
                  backgroundColor: comment.liked
                    ? 'rgba(239, 51, 64, 0.18)'
                    : isDark
                      ? 'rgba(255,255,255,0.07)'
                      : 'rgba(0,0,0,0.05)',
                  borderWidth: 1,
                  borderColor: comment.liked ? 'rgba(239, 51, 64, 0.55)' : bubbleBorder,
                  /* Mini-heart burst container */
                  overflow: 'visible',
                },
                pressStyle,
              ]}
            >
              {burst > 0 ? (
                <View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: -34,
                    bottom: -6,
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                  }}
                >
                  {COMMENT_LIKE_HEARTS.map((h) => (
                    <CommentLikeHeart key={h.id} progress={burstProgress} {...h} />
                  ))}
                </View>
              ) : null}

              <Animated.View style={popStyle}>
                <Heart
                  size={13}
                  color={comment.liked ? '#ef3340' : muted}
                  fill={comment.liked ? '#ef3340' : 'transparent'}
                  strokeWidth={2}
                />
              </Animated.View>
              <Text
                className="font-vazir-medium"
                style={{ color: comment.liked ? '#ef3340' : muted, fontSize: 11 }}
              >
                {toPersianDigits(comment.likes)}
              </Text>
            </Animated.View>
          </Pressable>

          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              removeComment(videoId, comment.id);
            }}
            hitSlop={8}
            style={({ pressed }) => ({
              opacity: pressed ? 0.5 : 0.85,
              padding: 5,
              borderRadius: 999,
              backgroundColor: pressed ? 'rgba(239,51,64,0.14)' : 'transparent',
            })}
          >
            <Trash2 size={13} color={muted} strokeWidth={1.9} />
          </Pressable>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

interface CommentsSheetProps {
  visible: boolean;
  videoId: number;
  onClose: () => void;
}

/**
 * Animated bottom sheet with the comments of a video. The root stays mounted
 * so `exiting` animations can play when the sheet closes.
 */
export function CommentsSheet({ visible, videoId, onClose }: CommentsSheetProps) {
  const { theme } = useUniwind();
  const isDark = theme === 'dark';
  const insets = useSafeAreaInsets();
  const [foreground, muted, accent] = useThemeColor(['foreground', 'muted', 'accent']);

  const comments = useSocialStore((s) => s.comments[videoId]);
  const addComment = useSocialStore((s) => s.addComment);
  const fetchVideoSocial = useSocialStore((s) => s.fetchVideoSocial);
  const profileName = useUserStore((s) => s.profileName);
  const showToast = useUiStore((s) => s.showToast);

  /* Refresh the shared comment list from the server each time the sheet opens. */
  useEffect(() => {
    if (visible) void fetchVideoSocial(videoId);
  }, [visible, videoId, fetchVideoSocial]);

  const [text, setText] = useState('');
  const scrollRef = useRef<ScrollViewInstance>(null);

  const closePop = useSharedValue(1);
  const closeStyle = useAnimatedStyle(() => ({ transform: [{ scale: closePop.value }] }));

  const sendPop = useSharedValue(1);
  const sendPopStyle = useAnimatedStyle(() => ({ transform: [{ scale: sendPop.value }] }));

  const submit = () => {
    const clean = text.trim();
    if (!clean) return;
    if (!profileName.trim()) {
      showToast(PROFILE_GATE_MESSAGE);
      return;
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    addComment(videoId, clean, profileName);
    setText('');
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: 0, animated: true }));
  };

  const borderColor = isDark ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.07)';
  const sheetBg = isDark ? '#11151A' : '#FAF8F4';
  const inputBg = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';

  return (
    <View
      style={[StyleSheet.absoluteFill, { zIndex: 60 }]}
      pointerEvents={visible ? 'auto' : 'none'}
    >
      {visible ? (
        <>
          <Animated.View
            entering={FadeIn.duration(300)}
            exiting={FadeOut.duration(240)}
            style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.68)' }]}
          >
            <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="بستن نظرات" />
          </Animated.View>

          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}
          >
            <Animated.View
              entering={SlideInDown.springify().damping(17).mass(0.9).stiffness(165)}
              exiting={SlideOutDown.duration(320)}
              style={{
                backgroundColor: sheetBg,
                borderTopLeftRadius: 28,
                borderTopRightRadius: 28,
                borderWidth: 1,
                borderColor,
                maxHeight: 460,
                /* Clear the floating tab bar (~77px) so the composer stays tappable. */
                paddingBottom: Math.max(insets.bottom, 12) + 76,
                overflow: 'hidden',
                shadowColor: '#000000',
                shadowOffset: { width: 0, height: -8 },
                shadowOpacity: 0.35,
                shadowRadius: 22,
                elevation: 18,
              }}
            >
              {/* Accent glow along the top edge */}
              <LinearGradient
                pointerEvents="none"
                colors={['rgba(239, 51, 64, 0)', 'rgba(255, 70, 84, 0.9)', 'rgba(239, 51, 64, 0)']}
                style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 2 }}
              />

              {/* Grabber */}
              <View style={{ alignItems: 'center', paddingTop: 10 }}>
                <View
                  style={{
                    width: 44,
                    height: 4.5,
                    borderRadius: 999,
                    backgroundColor: isDark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.14)',
                  }}
                />
              </View>

              {/* Header */}
              <View
                style={{
                  flexDirection: 'row-reverse',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingHorizontal: 18,
                  paddingTop: 12,
                  paddingBottom: 10,
                  borderBottomWidth: 1,
                  borderBottomColor: borderColor,
                }}
              >
                <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8 }}>
                  <MessageCircle size={17} color={accent} strokeWidth={2.2} />
                  <Text className="font-vazir-bold" style={{ color: foreground, fontSize: 15 }}>
                    نظرات
                  </Text>
                  <View
                    style={{
                      backgroundColor: 'rgba(239, 51, 64, 0.15)',
                      borderRadius: 999,
                      paddingHorizontal: 8,
                      paddingVertical: 1.5,
                    }}
                  >
                    <Text className="font-vazir-medium" style={{ color: '#ff4654', fontSize: 11 }}>
                      {toPersianDigits(comments?.length ?? 0)}
                    </Text>
                  </View>
                </View>

                <Pressable
                  hitSlop={10}
                  onPress={() => {
                    writeShared(closePop, () =>
                      withSequence(
                        withSpring(0.82, { damping: 14, stiffness: 340 }),
                        withSpring(1),
                      ),
                    );
                    onClose();
                  }}
                  style={{ padding: 4 }}
                >
                  <Animated.View style={closeStyle}>
                    <X size={19} color={muted} strokeWidth={2.2} />
                  </Animated.View>
                </Pressable>
              </View>

              {/* List */}
              <ScrollView
                ref={scrollRef}
                style={{ maxHeight: 300 }}
                contentContainerStyle={{
                  paddingHorizontal: 18,
                  paddingTop: 14,
                  paddingBottom: 10,
                  gap: 16,
                }}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                {(comments?.length ?? 0) === 0 ? (
                  <Animated.View
                    entering={FadeInDown.duration(420)}
                    style={{ alignItems: 'center', paddingVertical: 26, gap: 10 }}
                  >
                    <View
                      style={{
                        width: 58,
                        height: 58,
                        borderRadius: 29,
                        borderWidth: 1.5,
                        borderStyle: 'dashed',
                        borderColor: accent,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: 'rgba(239, 51, 64, 0.08)',
                      }}
                    >
                      <MessageCircle size={24} color={accent} strokeWidth={1.8} />
                    </View>
                    <Text className="font-vazir-semibold" style={{ color: foreground, fontSize: 14 }}>
                      هنوز نظری ثبت نشده
                    </Text>
                    <Text
                      className="font-vazir"
                      style={{ color: muted, fontSize: 12, textAlign: 'center' }}
                    >
                      اولین نظر را شما بنویسید
                    </Text>
                  </Animated.View>
                ) : (
                  (comments ?? []).map((c, i) => (
                    <CommentRow key={c.id} comment={c} videoId={videoId} index={i} />
                  ))
                )}
              </ScrollView>

              {/* Input — send button sits on the right (RTL) */}
              <View
                style={{
                  flexDirection: 'row-reverse',
                  alignItems: 'flex-end',
                  gap: 10,
                  paddingHorizontal: 16,
                  paddingTop: 12,
                  borderTopWidth: 1,
                  borderTopColor: borderColor,
                  backgroundColor: sheetBg,
                }}
              >
                <Pressable
                  disabled={!text.trim()}
                  onPress={submit}
                  onPressIn={() => {
                    writeShared(sendPop, () =>
                      withSpring(0.86, { damping: 14, stiffness: 360 }),
                    );
                  }}
                  onPressOut={() => {
                    writeShared(sendPop, () => withSpring(1, { damping: 10, stiffness: 240 }));
                  }}
                  style={({ pressed }) => ({
                    width: 42,
                    height: 42,
                    borderRadius: 21,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: text.trim() ? '#ef3340' : inputBg,
                    opacity: pressed ? 0.85 : text.trim() ? 1 : 0.6,
                    marginBottom: 1,
                  })}
                >
                  <Animated.View style={sendPopStyle}>
                    <Send
                      size={17}
                      color={text.trim() ? '#FFFFFF' : muted}
                      strokeWidth={2}
                      style={{ transform: [{ scaleX: -1 }] }}
                    />
                  </Animated.View>
                </Pressable>
                <TextInput
                  value={text}
                  onChangeText={setText}
                  placeholder="نظر خود را بنویسید..."
                  placeholderTextColor={muted}
                  multiline
                  maxLength={400}
                  className="font-vazir"
                  style={{
                    flex: 1,
                    color: foreground,
                    fontSize: 13.5,
                    textAlign: 'right',
                    backgroundColor: inputBg,
                    borderRadius: 20,
                    borderWidth: 1,
                    borderColor,
                    paddingHorizontal: 14,
                    paddingTop: 10,
                    paddingBottom: 10,
                    maxHeight: 110,
                  }}
                />
              </View>
            </Animated.View>
          </KeyboardAvoidingView>
        </>
      ) : null}
    </View>
  );
}

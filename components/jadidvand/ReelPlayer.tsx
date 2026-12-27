import { useQuery } from '@tanstack/react-query';
import { useEvent } from 'expo';
import { Directory, File, Paths } from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import * as Sharing from 'expo-sharing';
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { Check, Download, Eye, Heart, MessageCircle, Play, RefreshCw, Share2 } from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeInUp,
  FadeOut,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { CommentsSheet } from '@/components/jadidvand/CommentsSheet';
import { ScrubBar } from '@/components/jadidvand/ScrubBar';
import { fetchVideoDetail } from '@/lib/jadidvandApi';
import { formatDuration, toPersianDigits, type VideoItem } from '@/lib/jadidvandTypes';
import { usePlayerStore } from '@/lib/playerStore';
import { useSocialStore } from '@/lib/socialStore';
import { writeShared } from '@/lib/sharedValue';
import { useUiStore } from '@/lib/uiStore';
import { PROFILE_GATE_MESSAGE, useUserStore } from '@/lib/userStore';

/* -------------------------------------------------------------------------- */
/* Video surface                                                              */
/* -------------------------------------------------------------------------- */

interface VideoSurfaceProps {
  url: string;
  active: boolean;
  onPlayer: (player: VideoPlayer) => void;
  onTime: (position: number, duration: number, playing: boolean) => void;
  onStatus: (status: string) => void;
}

function VideoSurface({ url, active, onPlayer, onTime, onStatus }: VideoSurfaceProps) {
  const player = useVideoPlayer(url, (p) => {
    p.loop = true;
    p.timeUpdateEventInterval = 0.5;
  });

  const statusPayload = useEvent(player, 'statusChange', null);
  const timePayload = useEvent(player, 'timeUpdate', null);

  const onPlayerRef = useRef(onPlayer);
  const onTimeRef = useRef(onTime);
  const onStatusRef = useRef(onStatus);

  useEffect(() => {
    onPlayerRef.current = onPlayer;
    onTimeRef.current = onTime;
    onStatusRef.current = onStatus;
  }, [onPlayer, onTime, onStatus]);

  useEffect(() => {
    onPlayerRef.current(player);
  }, [player]);

  useEffect(() => {
    if (active) {
      player.play();
    } else {
      /* Leaving the reel (or the whole tab) stops playback and rewinds, so
         coming back always starts the video from the beginning. */
      player.pause();
      /* seekBy is a method call (allowed on hook-returned values), while a
         direct `currentTime = 0` assignment is rejected by react/immutability. */
      player.seekBy(-player.currentTime);
    }
  }, [active, player]);

  useEffect(() => {
    onStatusRef.current(statusPayload?.status ?? player.status);
  }, [statusPayload, player]);

  useEffect(() => {
    if (!timePayload) return;
    onTimeRef.current(timePayload.currentTime, player.duration, player.playing);
  }, [timePayload, player]);

  return (
    <VideoView
      player={player}
      /* On web the <video> is a replaced element: absoluteFill alone lets it
         keep its intrinsic aspect ratio, so an explicit 100% size is needed
         to fill the reel. `contain` shows the whole frame against the black
         backdrop. */
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: '100%',
        height: '100%',
      }}
      contentFit="contain"
      nativeControls={false}
      allowsPictureInPicture={false}
    />
  );
}

/* -------------------------------------------------------------------------- */
/* TikTok-style double-tap heart burst                                         */
/* -------------------------------------------------------------------------- */

/* Rising hearts that stream up from the bottom (TikTok signature). */
const FLOAT_HEARTS = [
  { id: 'f1', delay: 0.04, rise: 360, sway: 34, jitter: -74, size: 30, rotate: -26, color: '#ff4654' },
  { id: 'f2', delay: 0.1, rise: 430, sway: -28, jitter: 58, size: 24, rotate: 22, color: '#ff8a95' },
  { id: 'f3', delay: 0.17, rise: 320, sway: 40, jitter: -20, size: 20, rotate: -12, color: '#ff4654' },
  { id: 'f4', delay: 0.24, rise: 460, sway: -36, jitter: 96, size: 34, rotate: 30, color: '#ff6b76' },
  { id: 'f5', delay: 0.3, rise: 350, sway: 26, jitter: -118, size: 22, rotate: -34, color: '#ff8a95' },
  { id: 'f6', delay: 0.38, rise: 410, sway: -44, jitter: 12, size: 27, rotate: 16, color: '#ff4654' },
  { id: 'f7', delay: 0.45, rise: 300, sway: 30, jitter: 130, size: 19, rotate: 24, color: '#ffb3ba' },
  { id: 'f8', delay: 0.52, rise: 440, sway: -24, jitter: -46, size: 25, rotate: -18, color: '#ff4654' },
  { id: 'f9', delay: 0.6, rise: 340, sway: 38, jitter: 78, size: 21, rotate: 12, color: '#ff8a95' },
  { id: 'f10', delay: 0.66, rise: 400, sway: -32, jitter: -96, size: 28, rotate: -28, color: '#ff6b76' },
] as const;

function FloatHeart({
  progress,
  delay,
  rise,
  sway,
  jitter,
  size,
  rotate,
  color,
}: {
  progress: SharedValue<number>;
  delay: number;
  rise: number;
  sway: number;
  jitter: number;
  size: number;
  rotate: number;
  color: string;
}) {
  const style = useAnimatedStyle(() => {
    const span = 1 - delay;
    const p = Math.min(1, Math.max(0, (progress.value - delay) / span));
    const fadeIn = Math.min(1, p * 6);
    const fadeOut = p > 0.72 ? Math.max(0, (1 - p) / 0.28) : 1;
    return {
      opacity: fadeIn * fadeOut,
      transform: [
        { translateX: jitter + sway * Math.sin(p * Math.PI * 2) },
        { translateY: -rise * p },
        { scale: 0.55 + Math.sin(p * Math.PI) * 0.5 },
        { rotate: `${rotate * p}deg` },
      ],
    };
  }, [delay, rise, sway, jitter, rotate]);

  return (
    <Animated.View style={[{ position: 'absolute', bottom: 120, left: '50%' }, style]}>
      <Heart size={size} color={color} fill={color} strokeWidth={1.5} />
    </Animated.View>
  );
}

/**
 * TikTok-style like burst: a big heart pops exactly where you tapped with an
 * elastic wobble, two rings pulse outward and a stream of small hearts floats
 * up from the bottom. Runs for ~1.7s so it never feels rushed.
 */
function HeartBurst({ trigger, x, y }: { trigger: number; x: number | null; y: number | null }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    if (trigger === 0) return;
    progress.value = 0;
    progress.value = withDelay(30, withTiming(1, { duration: 1700, easing: Easing.linear }));
  }, [trigger, progress]);

  /* Main heart: pop → settle → gentle rise + fade. */
  const heartStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const scale =
      p <= 0.16
        ? 0.3 + (p / 0.16) * 1.02
        : p <= 0.3
          ? 1.32 - ((p - 0.16) / 0.14) * 0.32
          : p <= 0.8
            ? 1 + Math.sin((p - 0.3) * 6) * 0.03
            : 1 - (p - 0.8) * 0.6;
    const opacity = p < 0.06 ? p / 0.06 : p > 0.84 ? Math.max(0, (1 - p) / 0.16) : 1;
    /* Elastic side-wobble as it lands, then straightens out. */
    const rotate = p <= 0.5 ? -16 * Math.cos(p * Math.PI * 4) * (1 - p * 1.6) : 0;
    const rise = p > 0.76 ? -((p - 0.76) / 0.24) * 84 : 0;
    return {
      opacity,
      transform: [{ scale }, { translateY: rise }, { rotate: `${rotate}deg` }],
    };
  });

  /* Soft red glow disc behind the heart. */
  const glowStyle = useAnimatedStyle(() => {
    const p = progress.value;
    if (p <= 0) return { opacity: 0, transform: [{ scale: 0.4 }] };
    const fade = p > 0.4 ? Math.max(0, (1 - p) / 0.6) : 1;
    return {
      opacity: Math.min(1, p * 8) * 0.7 * fade,
      transform: [{ scale: 0.4 + p * 1.6 }],
    };
  });

  /* Double pulse rings — hidden completely before/after the burst. */
  const ringStyle = useAnimatedStyle(() => {
    const p = progress.value;
    if (p <= 0) return { opacity: 0, transform: [{ scale: 0.5 }] };
    return {
      opacity: Math.max(0, 0.55 - p * 1.1),
      transform: [{ scale: 0.5 + p * 2 }],
    };
  });

  const ring2Style = useAnimatedStyle(() => {
    const p = Math.max(0, progress.value - 0.12);
    if (progress.value <= 0) return { opacity: 0, transform: [{ scale: 0.4 }] };
    return {
      opacity: Math.max(0, 0.4 - p * 1),
      transform: [{ scale: 0.4 + p * 2.2 }],
    };
  });

  if (trigger === 0) return null;

  /* Heart anchored at the tap point, or screen center for the like button. */
  const anchorStyle =
    x !== null && y !== null
      ? { position: 'absolute' as const, left: x - 110, top: y - 110, width: 220, height: 220 }
      : { position: 'absolute' as const, left: 0, right: 0, top: 0, bottom: 0 };

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* Glow + rings + heart at the tap point */}
      <View style={[anchorStyle, { alignItems: 'center', justifyContent: 'center' }]}>
        <Animated.View style={[{ position: 'absolute' }, glowStyle]}>
          <View
            style={{
              width: 230,
              height: 230,
              borderRadius: 115,
              backgroundColor: 'rgba(239, 51, 64, 0.3)',
            }}
          />
        </Animated.View>
        <Animated.View style={[{ position: 'absolute' }, ringStyle]}>
          <View
            style={{
              width: 140,
              height: 140,
              borderRadius: 70,
              borderWidth: 3,
              borderColor: 'rgba(255, 70, 84, 0.9)',
            }}
          />
        </Animated.View>
        <Animated.View style={[{ position: 'absolute' }, ring2Style]}>
          <View
            style={{
              width: 140,
              height: 140,
              borderRadius: 70,
              borderWidth: 2,
              borderColor: 'rgba(255, 170, 180, 0.7)',
            }}
          />
        </Animated.View>

        <Animated.View style={heartStyle}>
          {/* No shadow here: on web RN turns shadow props into a rectangular
              box-shadow around the svg, which showed as a square behind the
              heart. The circular glow disc below provides the halo instead. */}
          <Heart size={128} color="#ff4654" fill="#ff4654" strokeWidth={1.5} />
        </Animated.View>
      </View>

      {/* Stream of small hearts rising from the bottom */}
      {FLOAT_HEARTS.map((h) => (
        <FloatHeart key={h.id} progress={progress} {...h} />
      ))}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Action button                                                              */
/* -------------------------------------------------------------------------- */

function ReelAction({
  onPress,
  children,
  count,
  active = false,
  activeColor = '#ef3340',
}: {
  onPress: () => void;
  children: ReactNode;
  count?: number;
  active?: boolean;
  activeColor?: string;
}) {
  const scale = useSharedValue(1);
  const aStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => {
        writeShared(scale, () => withSpring(0.86, { damping: 15, stiffness: 340 }));
      }}
      onPressOut={() => {
        writeShared(scale, () => withSpring(1, { damping: 12, stiffness: 260 }));
      }}
      hitSlop={6}
      style={{ alignItems: 'center', gap: 5 }}
    >
      <Animated.View
        style={[
          {
            width: 46,
            height: 46,
            borderRadius: 23,
            backgroundColor: 'rgba(12, 14, 18, 0.55)',
            borderWidth: 1,
            borderColor: active ? activeColor : 'rgba(255,255,255,0.16)',
            alignItems: 'center',
            justifyContent: 'center',
          },
          aStyle,
        ]}
      >
        {children}
      </Animated.View>
      {count !== undefined && count > 0 ? (
        <Animated.Text
          entering={FadeIn.duration(240)}
          className="font-vazir-medium"
          style={{ color: '#F2F1EE', fontSize: 11, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 4 }}
        >
          {toPersianDigits(count)}
        </Animated.Text>
      ) : null}
    </Pressable>
  );
}

/* Clipboard fallback for browsers without the Web Share API (and without
   navigator.clipboard on insecure origins). Returns whether the copy worked. */
function copyWithTextarea(value: string): boolean {
  if (typeof document === 'undefined') return false;
  const area = document.createElement('textarea');
  area.value = value;
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    /* copy is unavailable — stay silent instead of crashing */
  }
  area.remove();
  return copied;
}

/* -------------------------------------------------------------------------- */
/* Reel player                                                                 */
/* -------------------------------------------------------------------------- */

interface ReelPlayerProps {
  item: VideoItem;
  active: boolean;
  /** Full height of the reel. */
  height: number;
  /** Distance from the bottom edge reserved for floating bars (tab bar, mini player). */
  bottomInset: number;
  /** When provided, a close/back button is rendered with an animated press. */
  onClose?: () => void;
}

export function ReelPlayer({ item, active, height, bottomInset, onClose }: ReelPlayerProps) {
  const [player, setPlayer] = useState<VideoPlayer | null>(null);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [pausedByUser, setPausedByUser] = useState(false);
  const [mediaError, setMediaError] = useState(false);
  const [surfaceKey, setSurfaceKey] = useState(0);
  /* Burst counter + the exact tap point, so the heart lands where you tapped. */
  const [burst, setBurst] = useState<{ n: number; x: number | null; y: number | null }>({
    n: 0,
    x: null,
    y: null,
  });
  const [commentsOpen, setCommentsOpen] = useState(false);

  const playerRef = useRef<VideoPlayer | null>(null);
  const wasPlayingRef = useRef(false);

  const liked = useSocialStore((s) => s.likedVideos[item.id] ?? false);
  const likeVideo = useSocialStore((s) => s.likeVideo);
  const toggleVideoLike = useSocialStore((s) => s.toggleVideoLike);
  const commentCount = useSocialStore((s) => s.comments[item.id]?.length ?? 0);
  /* Shared server-side counters (aggregated across devices) with a local
     fallback while offline. */
  const viewCount = useSocialStore((s) => s.videoViewCount(item.id));
  const markVideoViewed = useSocialStore((s) => s.markVideoViewed);
  const fetchVideoSocial = useSocialStore((s) => s.fetchVideoSocial);
  const profileName = useUserStore((s) => s.profileName);
  const showToast = useUiStore((s) => s.showToast);

  const detailQuery = useQuery({
    queryKey: ['video-detail', item.id],
    queryFn: () => fetchVideoDetail(item.id),
    enabled: active,
    staleTime: 1000 * 60 * 5,
    retry: 1,
  });

  const videoUrl = detailQuery.data?.videoUrl ?? null;
  const detailFailed = detailQuery.isError;

  const likePop = useSharedValue(1);
  const likePopStyle = useAnimatedStyle(() => ({ transform: [{ scale: likePop.value }] }));

  const [linkCopied, setLinkCopied] = useState(false);
  const [downloadState, setDownloadState] = useState<'idle' | 'working' | 'done'>('idle');
  /* Shared like total from the server (falls back to local 0/1 offline). */
  const likeCount = useSocialStore((s) => s.videoLikeCount(item.id));
  const markLinkCopied = () => setLinkCopied(true);

  /* Likes & comments require a registered profile name. */
  const ensureProfile = () => {
    if (profileName.trim()) return true;
    showToast(PROFILE_GATE_MESSAGE);
    return false;
  };

  /* Auto-hide the "link copied" confirmation pill. Every branch returns a
     cleanup so react/consistent-return stays happy. */
  useEffect(() => {
    if (linkCopied) {
      const timer = setTimeout(() => setLinkCopied(false), 1900);
      return () => clearTimeout(timer);
    }
    return () => {};
  }, [linkCopied]);

  /* Count one view per video the first time it actually plays. */
  useEffect(() => {
    if (active && ready) markVideoViewed(item.id);
  }, [active, ready, item.id, markVideoViewed]);

  /* Pull the shared like/view/comment totals for this video while it is on
     screen, so both phones show the same numbers. */
  useEffect(() => {
    if (active) void fetchVideoSocial(item.id);
  }, [active, item.id, fetchVideoSocial]);

  /* Pause the background audio player the first time this reel becomes active. */
  useEffect(() => {
    if (!active) return;
    const { isPlaying, togglePlayPause } = usePlayerStore.getState();
    if (isPlaying) togglePlayPause();
  }, [active]);

  const handlePlayer = (next: VideoPlayer) => {
    playerRef.current = next;
    setPlayer(next);
  };

  const handleTime = (nextPosition: number, nextDuration: number, isPlayingNow: boolean) => {
    setPosition(nextPosition);
    if (Number.isFinite(nextDuration) && nextDuration > 0 && nextDuration !== duration) {
      setDuration(nextDuration);
    }
    /* Time updates only flow while the player is running, so they are a safe
       place to clear a stale "paused by user" flag after re-activation. */
    if (isPlayingNow) {
      setPlaying(true);
      setPausedByUser(false);
    }
  };

  const handleStatus = (status: string) => {
    const isReady = status === 'readyToPlay';
    setReady(isReady);
    setMediaError(status === 'error');
    setPlaying(isReady && !pausedByUser);
  };

  const seekTo = (ratio: number) => {
    const p = playerRef.current;
    const total = p?.duration || duration;
    if (!p || !Number.isFinite(total) || total <= 0) return;
    const next = Math.min(1, Math.max(0, ratio)) * total;
    p.currentTime = next;
    setPosition(next);
  };

  const handleDoubleTap = (tapX: number, tapY: number) => {
    if (!ensureProfile()) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (!liked) {
      likeVideo(item.id);
      writeShared(likePop, () =>
        withSequence(
          withSpring(1.32, { damping: 9, stiffness: 320 }),
          withSpring(1, { damping: 12 }),
        ),
      );
    }
    setBurst((b) => ({ n: b.n + 1, x: tapX, y: tapY }));
  };

  /* Single tap toggles playback. Kept free of ref access because it is invoked
     from a gesture callback, which `react/refs` treats as render-time code. */
  const handleSingleTap = () => {
    if (!player) return;
    void Haptics.selectionAsync();
    if (playing) {
      player.pause();
      setPlaying(false);
      setPausedByUser(true);
    } else {
      player.play();
      setPlaying(true);
      setPausedByUser(false);
    }
  };

  const doubleTap = Gesture.Tap() // oxlint-disable-line react/capitalized-calls -- RNGH factory API
    .numberOfTaps(2)
    .maxDuration(300)
    .onEnd((event, success) => {
      if (success) runOnJS(handleDoubleTap)(event.x, event.y);
    });

  // The single tap only activates after the double-tap has failed
  // (requireToFail), so a double-tap never also toggles play/pause.
  const singleTap = Gesture.Tap() // oxlint-disable-line react/capitalized-calls -- RNGH factory API
    .maxDuration(600)
    .requireExternalGestureToFail(doubleTap)
    .onEnd((_event, success) => {
      if (success) runOnJS(handleSingleTap)();
    });

  const taps = Gesture.Simultaneous(doubleTap, singleTap); // oxlint-disable-line react/capitalized-calls -- RNGH factory API

  const handleShare = () => {
    void Haptics.selectionAsync();
    const url = item.pageUrl;
    if (Platform.OS !== 'web') {
      void Share.share({ message: `${item.title}\n${url}` }).catch(() => {});
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      void navigator.share({ title: item.title, url }).catch(() => {});
      return;
    }
    /* No Web Share API: copy the link instead of throwing an error. */
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(url)
        .then(markLinkCopied)
        .catch(() => {
          if (copyWithTextarea(url)) markLinkCopied();
        });
    } else if (copyWithTextarea(url)) {
      markLinkCopied();
    }
  };

  /* Download the video: a real file download on web, save-to-device (via the
     system share sheet) on Android/iOS. */
  const handleDownload = () => {
    void Haptics.selectionAsync();
    if (downloadState !== 'idle') return;
    const url = detailQuery.data?.videoUrl;
    if (!url) return;
    setDownloadState('working');

    if (Platform.OS === 'web') {
      void (async () => {
        try {
          const res = await fetch(url);
          const blob = await res.blob();
          const href = URL.createObjectURL(blob);
          const anchor = document.createElement('a');
          anchor.href = href;
          anchor.download = `jadidvand-${item.id}.mp4`;
          document.body.appendChild(anchor);
          anchor.click();
          anchor.remove();
          setTimeout(() => URL.revokeObjectURL(href), 5000);
        } catch {
          /* CORS blocked the blob: open the file so it can be saved manually. */
          const anchor = document.createElement('a');
          anchor.href = url;
          anchor.target = '_blank';
          anchor.rel = 'noopener';
          document.body.appendChild(anchor);
          anchor.click();
          anchor.remove();
        }
        setDownloadState('done');
      })();
      return;
    }

    void (async () => {
      try {
        const dir = new Directory(Paths.document, 'jadidvand');
        if (!dir.exists) dir.create({ idempotent: true });
        const ext = /\.webm(\?|$)/i.test(url) ? 'webm' : 'mp4';
        const saved = await File.downloadFileAsync(url, new File(dir, `${item.id}-${Date.now()}.${ext}`));
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(saved.uri, { dialogTitle: 'ذخیره ویدیو' });
        }
        setDownloadState('done');
      } catch {
        setDownloadState('idle');
      }
    })();
  };

  const handleToggleLike = () => {
    if (!ensureProfile()) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    toggleVideoLike(item.id);
    writeShared(likePop, () =>
      withSequence(
        withSpring(1.32, { damping: 9, stiffness: 320 }),
        withSpring(1, { damping: 12 }),
      ),
    );
    /* Spectacular burst whenever the video becomes liked (Instagram-style). */
    if (!liked) setBurst((b) => ({ n: b.n + 1, x: null, y: null }));
  };

  const scrimTopHeight = 150;
  const scrimBottomHeight = 320;

  return (
    <View style={{ width: '100%', height, backgroundColor: '#000000', overflow: 'hidden' }}>
      {/* Pure black backdrop — the video's own cover is never shown behind it */}

      {videoUrl ? (
        <VideoSurface
          key={`${videoUrl}-${surfaceKey}`}
          url={videoUrl}
          active={active}
          onPlayer={handlePlayer}
          onTime={handleTime}
          onStatus={handleStatus}
        />
      ) : null}

      <LinearGradient
        pointerEvents="none"
        colors={['rgba(0,0,0,0.62)', 'rgba(0,0,0,0.18)', 'transparent']}
        locations={[0, 0.55, 1]}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: scrimTopHeight }}
      />
      <LinearGradient
        pointerEvents="none"
        colors={['transparent', 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0.86)']}
        locations={[0, 0.45, 1]}
        style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: scrimBottomHeight }}
      />

      {/* Tap layer: double tap = like, single tap = play / pause */}
      <GestureDetector gesture={taps}>
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
          {playing ? null : player && ready ? (
            <Animated.View
              pointerEvents="none"
              entering={FadeIn.duration(160)}
              exiting={FadeOut.duration(160)}
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: 0,
                bottom: 0,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <View
                style={{
                  width: 82,
                  height: 82,
                  borderRadius: 41,
                  backgroundColor: 'rgba(10, 12, 16, 0.5)',
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.28)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Play size={34} color="#FFFFFF" fill="#FFFFFF" strokeWidth={1.5} />
              </View>
            </Animated.View>
          ) : null}
          <HeartBurst trigger={burst.n} x={burst.x} y={burst.y} />
        </View>
      </GestureDetector>

      {/* Loading / error states */}
      {active && !videoUrl && !detailFailed && !mediaError ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ActivityIndicator size="large" color="#ff4654" />
        </View>
      ) : null}

      {detailFailed || mediaError ? (
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            paddingHorizontal: 40,
          }}
        >
          <View
            style={{
              backgroundColor: 'rgba(12, 14, 18, 0.78)',
              borderRadius: 20,
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.14)',
              padding: 18,
              alignItems: 'center',
              gap: 10,
            }}
          >
            <Text
              className="font-vazir-medium"
              style={{ color: '#F2F1EE', fontSize: 13, textAlign: 'center' }}
            >
              بارگذاری ویدئو ناموفق بود
            </Text>
            <Pressable
              onPress={() => {
                if (mediaError) {
                  /* Remount the video surface with a fresh player instance. */
                  setMediaError(false);
                  setReady(false);
                  setPlaying(false);
                  setSurfaceKey((k) => k + 1);
                  return;
                }
                void detailQuery.refetch();
              }}
              style={{
                flexDirection: 'row-reverse',
                alignItems: 'center',
                gap: 6,
                backgroundColor: 'rgba(239, 51, 64, 0.18)',
                borderWidth: 1,
                borderColor: 'rgba(239, 51, 64, 0.5)',
                borderRadius: 999,
                paddingHorizontal: 14,
                paddingVertical: 7,
              }}
            >
              <RefreshCw size={14} color="#ff4654" strokeWidth={2} />
              <Text className="font-vazir-semibold" style={{ color: '#ff4654', fontSize: 12 }}>
                تلاش دوباره
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Close / back */}
      {onClose ? (
        <Animated.View
          entering={FadeIn.duration(260)}
          style={{
            position: 'absolute',
            top: 14,
            right: 14,
            zIndex: 12,
          }}
        >
          <Pressable
            onPress={onClose}
            hitSlop={10}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: 'rgba(12, 14, 18, 0.6)',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.16)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: '#F2F1EE', fontSize: 20, lineHeight: 22, marginTop: -2 }}>✕</Text>
          </Pressable>
        </Animated.View>
      ) : null}

      {/* Action column — like & comment on the right, above the caption */}
      <Animated.View
        entering={FadeInUp.delay(140).duration(420)}
        style={{
          position: 'absolute',
          right: 12,
          bottom: bottomInset + 196,
          gap: 15,
          alignItems: 'center',
          zIndex: 12,
        }}
      >
        <Animated.View style={likePopStyle}>
          <ReelAction onPress={handleToggleLike} count={likeCount} active={liked}>
            <Heart
              size={23}
              color={liked ? '#ff4654' : '#FFFFFF'}
              fill={liked ? '#ff4654' : 'transparent'}
              strokeWidth={2}
            />
          </ReelAction>
        </Animated.View>

        <ReelAction onPress={() => setCommentsOpen(true)} count={commentCount}>
          <MessageCircle size={23} color="#FFFFFF" strokeWidth={2} />
        </ReelAction>
      </Animated.View>

      {/* Action column — share, download & views on the left */}
      <Animated.View
        entering={FadeInUp.delay(220).duration(420)}
        style={{
          position: 'absolute',
          left: 12,
          bottom: bottomInset + 96,
          gap: 15,
          alignItems: 'center',
          zIndex: 12,
        }}
      >
        <ReelAction onPress={handleShare}>
          <Share2 size={22} color="#FFFFFF" strokeWidth={2} />
        </ReelAction>

        {/* Download (replaces the old bookmark/save button) */}
        <ReelAction
          onPress={handleDownload}
          active={downloadState === 'done'}
          activeColor="#4ADE80"
        >
          {downloadState === 'working' ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : downloadState === 'done' ? (
            <Check size={22} color="#4ADE80" strokeWidth={2.4} />
          ) : (
            <Download size={22} color="#FFFFFF" strokeWidth={2} />
          )}
        </ReelAction>

        {/* Views counter */}
        <View style={{ alignItems: 'center', gap: 5 }}>
          <View
            style={{
              width: 46,
              height: 46,
              borderRadius: 23,
              backgroundColor: 'rgba(12, 14, 18, 0.55)',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.16)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Eye size={21} color="#FFFFFF" strokeWidth={2} />
          </View>
          <Text
            className="font-vazir-medium"
            style={{
              color: '#F2F1EE',
              fontSize: 11,
              textShadowColor: 'rgba(0,0,0,0.6)',
              textShadowRadius: 4,
            }}
          >
            {toPersianDigits(viewCount)}
          </Text>
        </View>
      </Animated.View>

      {/* "Link copied" confirmation pill (web share fallback) */}
      {linkCopied ? (
        <Animated.View
          entering={FadeInDown.springify().damping(16).mass(0.7)}
          exiting={FadeOut.duration(220)}
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 56,
            left: 0,
            right: 0,
            alignItems: 'center',
            zIndex: 14,
          }}
        >
          <View
            style={{
              backgroundColor: 'rgba(12, 14, 18, 0.88)',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.18)',
              borderRadius: 999,
              paddingHorizontal: 15,
              paddingVertical: 7,
            }}
          >
            <Text className="font-vazir-medium" style={{ color: '#F2F1EE', fontSize: 12 }}>
              لینک کپی شد
            </Text>
          </View>
        </Animated.View>
      ) : null}

      {/* Caption */}
      <Animated.View
        entering={FadeInUp.delay(80).duration(460)}
        style={{
          position: 'absolute',
          right: 14,
          bottom: bottomInset + 78,
          maxWidth: '74%',
          alignItems: 'flex-end',
          gap: 7,
          zIndex: 11,
        }}
      >
        <View
          style={{
            flexDirection: 'row-reverse',
            alignItems: 'center',
            gap: 7,
            backgroundColor: 'rgba(12, 14, 18, 0.6)',
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.16)',
            borderRadius: 999,
            paddingHorizontal: 11,
            paddingVertical: 4,
          }}
        >
          <View
            style={{
              width: 7,
              height: 7,
              borderRadius: 4,
              backgroundColor: '#ef3340',
            }}
          />
          <Text className="font-vazir-medium" style={{ color: '#F2F1EE', fontSize: 11 }}>
            {item.style || 'ویدئو'}
          </Text>
        </View>

        <Text
          numberOfLines={2}
          className="font-vazir-bold"
          style={{
            color: '#FFFFFF',
            fontSize: 16,
            lineHeight: 27,
            textAlign: 'right',
            textShadowColor: 'rgba(0,0,0,0.7)',
            textShadowRadius: 6,
          }}
        >
          {item.title}
        </Text>

        <Text
          className="font-vazir"
          style={{
            color: 'rgba(255,255,255,0.78)',
            fontSize: 12,
            textAlign: 'right',
            textShadowColor: 'rgba(0,0,0,0.7)',
            textShadowRadius: 5,
          }}
        >
          کربلایی محمدرضا جدیدوند
        </Text>
      </Animated.View>

      {/* Seek bar */}
      <Animated.View
        entering={FadeInUp.delay(200).duration(420)}
        style={{
          position: 'absolute',
          left: 14,
          right: 14,
          bottom: bottomInset,
          zIndex: 12,
        }}
      >
        <View
          style={{
            flexDirection: 'row-reverse',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 2,
          }}
        >
          <Text
            className="font-vazir-medium"
            style={{ color: 'rgba(255,255,255,0.85)', fontSize: 11 }}
          >
            {formatDuration(position)}
          </Text>
          <Text className="font-vazir" style={{ color: 'rgba(255,255,255,0.6)', fontSize: 11 }}>
            {formatDuration(duration)}
          </Text>
        </View>

        <ScrubBar
          progress={duration > 0 ? position / duration : 0}
          position={position}
          duration={duration}
          color="#ef3340"
          trackColor="rgba(255,255,255,0.24)"
          onScrubStart={() => {
            const p = playerRef.current;
            wasPlayingRef.current = Boolean(p?.playing);
            if (p?.playing) {
              p.pause();
              setPlaying(false);
            }
          }}
          onSeek={(ratio) => {
            seekTo(ratio);
            const p = playerRef.current;
            if (wasPlayingRef.current && p) {
              p.play();
              setPlaying(true);
            }
          }}
        />
      </Animated.View>

      <CommentsSheet visible={commentsOpen} videoId={item.id} onClose={() => setCommentsOpen(false)} />
    </View>
  );
}

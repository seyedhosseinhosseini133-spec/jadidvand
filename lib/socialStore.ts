import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

import {
  fetchSocialState,
  postSocialComment,
  postSocialCommentDelete,
  postSocialCommentLike,
  postSocialLike,
  postSocialView,
} from '@/lib/socialApi';

/* v3: counters moved server-side (Cloudflare Worker + D1) so likes, views and
   comments are shared by every device. Local storage now only caches the last
   known server state and keeps an offline fallback. */
const STORAGE_KEY = '@jadidvand_social_v3';
const DEVICE_KEY = '@jadidvand_device_id';

export interface VideoComment {
  id: string;
  text: string;
  /** Profile name of the author at the time of posting. */
  author: string;
  createdAt: number;
  likes: number;
  liked: boolean;
}

interface PersistedSocialState {
  likedVideos: Record<number, boolean>;
  comments: Record<number, VideoComment[]>;
  videoViews: Record<number, number>;
  likeCounts: Record<number, number>;
  viewCounts: Record<number, number>;
}

interface SocialStore extends PersistedSocialState {
  hydrated: boolean;
  /** Anonymous per-device id — how the server tells the two phones apart. */
  deviceId: string;
  hydrate: () => Promise<void>;
  /** Pull the shared server state for one video (likes/views/comments). */
  fetchVideoSocial: (videoId: number) => Promise<void>;
  isVideoLiked: (videoId: number) => boolean;
  videoLikeCount: (videoId: number) => number;
  videoViewCount: (videoId: number) => number;
  likeVideo: (videoId: number) => void;
  toggleVideoLike: (videoId: number) => void;
  markVideoViewed: (videoId: number) => void;
  commentsFor: (videoId: number) => VideoComment[];
  commentCount: (videoId: number) => number;
  addComment: (videoId: number, text: string, author: string) => void;
  removeComment: (videoId: number, commentId: string) => void;
  toggleCommentLike: (videoId: number, commentId: string) => void;
}

const DEFAULT_STATE: PersistedSocialState = {
  likedVideos: {},
  comments: {},
  videoViews: {},
  likeCounts: {},
  viewCounts: {},
};

function persist(state: PersistedSocialState) {
  const payload: PersistedSocialState = {
    likedVideos: state.likedVideos,
    comments: state.comments,
    videoViews: state.videoViews,
    likeCounts: state.likeCounts,
    viewCounts: state.viewCounts,
  };
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(payload)).catch(() => {});
}

function newDeviceId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `d-${Date.now().toString(36)}-${rand}`;
}

const EMPTY_COMMENTS: VideoComment[] = [];

export const useSocialStore = create<SocialStore>((set, get) => ({
  ...DEFAULT_STATE,
  hydrated: false,
  deviceId: '',

  hydrate: async () => {
    try {
      const [raw, device] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEY),
        AsyncStorage.getItem(DEVICE_KEY),
      ]);
      let deviceId = device;
      if (!deviceId) {
        deviceId = newDeviceId();
        AsyncStorage.setItem(DEVICE_KEY, deviceId).catch(() => {});
      }
      const base = { deviceId, hydrated: true };
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedSocialState>;
        set({
          ...base,
          likedVideos:
            parsed.likedVideos && typeof parsed.likedVideos === 'object' ? parsed.likedVideos : {},
          comments:
            parsed.comments && typeof parsed.comments === 'object' ? parsed.comments : {},
          videoViews:
            parsed.videoViews && typeof parsed.videoViews === 'object' ? parsed.videoViews : {},
          likeCounts:
            parsed.likeCounts && typeof parsed.likeCounts === 'object' ? parsed.likeCounts : {},
          viewCounts:
            parsed.viewCounts && typeof parsed.viewCounts === 'object' ? parsed.viewCounts : {},
        });
        return;
      }
      set(base);
    } catch {
      // ignore corrupted storage
      set({ hydrated: true });
    }
  },

  fetchVideoSocial: async (videoId) => {
    const { deviceId } = get();
    if (!deviceId) return;
    try {
      const state = await fetchSocialState(videoId, deviceId);
      set((prev) => {
        const next = {
          likeCounts: { ...prev.likeCounts, [videoId]: state.likeCount },
          viewCounts: { ...prev.viewCounts, [videoId]: state.viewCount },
          likedVideos: { ...prev.likedVideos, [videoId]: state.liked },
          comments: { ...prev.comments, [videoId]: state.comments },
        };
        persist({ ...prev, ...next });
        return next;
      });
    } catch {
      // Offline — the local fallback keeps showing the cached numbers.
    }
  },

  isVideoLiked: (videoId) => get().likedVideos[videoId] ?? false,

  /* Server total when known, else the local 0/1 fallback (offline). */
  videoLikeCount: (videoId) =>
    get().likeCounts[videoId] ?? (get().likedVideos[videoId] ? 1 : 0),

  videoViewCount: (videoId) =>
    get().viewCounts[videoId] ?? get().videoViews[videoId] ?? 0,

  likeVideo: (videoId) => {
    if (get().likedVideos[videoId]) return;
    get().toggleVideoLike(videoId);
  },

  toggleVideoLike: (videoId) => {
    const { deviceId } = get();
    const wasLiked = get().likedVideos[videoId] ?? false;
    const on = !wasLiked;
    // Optimistic: flip locally first so the tap feels instant.
    set((state) => {
      const nextLiked = { ...state.likedVideos };
      if (on) nextLiked[videoId] = true;
      else delete nextLiked[videoId];
      const current = state.likeCounts[videoId] ?? (wasLiked ? 1 : 0);
      const nextCounts = {
        ...state.likeCounts,
        [videoId]: Math.max(0, current + (on ? 1 : -1)),
      };
      persist({ ...state, likedVideos: nextLiked, likeCounts: nextCounts });
      return { likedVideos: nextLiked, likeCounts: nextCounts };
    });
    if (!deviceId) return;
    postSocialLike(videoId, deviceId, on)
      .then((res) => {
        set((state) => {
          const next = { ...state.likeCounts, [videoId]: res.likeCount };
          persist({ ...state, likeCounts: next });
          return { likeCounts: next };
        });
      })
      .catch(() => {
        // Server unreachable — roll the optimistic count back.
        set((state) => {
          const current = state.likeCounts[videoId] ?? 0;
          const next = { ...state.likeCounts, [videoId]: Math.max(0, current + (on ? -1 : 1)) };
          persist({ ...state, likeCounts: next });
          return { likeCounts: next };
        });
      });
  },

  markVideoViewed: (videoId) => {
    const { deviceId } = get();
    /* Unique real view: counted once per video on this device, never
       re-counted when the user scrolls back to it. No fake baselines. */
    if (get().videoViews[videoId]) return;
    set((state) => {
      const next = { ...state.videoViews, [videoId]: 1 };
      persist({ ...state, videoViews: next });
      return { videoViews: next };
    });
    if (!deviceId) return;
    postSocialView(videoId, deviceId)
      .then((res) => {
        set((state) => {
          const next = { ...state.viewCounts, [videoId]: res.viewCount };
          persist({ ...state, viewCounts: next });
          return { viewCounts: next };
        });
      })
      .catch(() => {
        // Offline: the local flag still prevents double counting later.
      });
  },

  commentsFor: (videoId) => get().comments[videoId] ?? EMPTY_COMMENTS,

  commentCount: (videoId) => get().comments[videoId]?.length ?? 0,

  addComment: (videoId, text, author) => {
    const clean = text.trim();
    if (!clean) return;
    const { deviceId } = get();
    const authorName = author.trim().slice(0, 40);
    const local: VideoComment = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      text: clean,
      author: authorName,
      createdAt: Date.now(),
      likes: 0,
      liked: false,
    };
    // Optimistic local insert so the comment appears immediately.
    set((state) => {
      const next = {
        ...state.comments,
        [videoId]: [local, ...(state.comments[videoId] ?? [])],
      };
      persist({ ...state, comments: next });
      return { comments: next };
    });
    if (!deviceId) return;
    postSocialComment(videoId, deviceId, authorName, clean)
      .then((res) => {
        // Replace the optimistic entry with the server copy (real id).
        set((state) => {
          const list = state.comments[videoId] ?? [];
          const next = {
            ...state.comments,
            [videoId]: list.map((c) => (c.id === local.id ? res.comment : c)),
          };
          persist({ ...state, comments: next });
          return { comments: next };
        });
      })
      .catch(() => {
        // Offline: the comment stays visible locally.
      });
  },

  removeComment: (videoId, commentId) => {
    const { deviceId } = get();
    set((state) => {
      const list = state.comments[videoId];
      if (!list) return {};
      const next = { ...state.comments, [videoId]: list.filter((c) => c.id !== commentId) };
      persist({ ...state, comments: next });
      return { comments: next };
    });
    if (!deviceId) return;
    postSocialCommentDelete(commentId, deviceId).catch(() => {});
  },

  toggleCommentLike: (videoId, commentId) => {
    const { deviceId } = get();
    const wasLiked =
      get().comments[videoId]?.find((c) => c.id === commentId)?.liked ?? false;
    const on = !wasLiked;
    set((state) => {
      const list = state.comments[videoId];
      if (!list) return {};
      const next = {
        ...state.comments,
        [videoId]: list.map((c) =>
          c.id === commentId
            ? { ...c, liked: on, likes: Math.max(0, c.likes + (on ? 1 : -1)) }
            : c,
        ),
      };
      persist({ ...state, comments: next });
      return { comments: next };
    });
    if (!deviceId) return;
    postSocialCommentLike(commentId, deviceId, on)
      .then((res) => {
        set((state) => {
          const list = state.comments[videoId];
          if (!list) return {};
          const next = {
            ...state.comments,
            [videoId]: list.map((c) =>
              c.id === commentId ? { ...c, likes: res.likes, liked: res.liked } : c,
            ),
          };
          persist({ ...state, comments: next });
          return { comments: next };
        });
      })
      .catch(() => {});
  },
}));

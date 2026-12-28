import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';
import { create } from 'zustand';

import {
  fetchSocialState,
  postSocialComment,
  postSocialCommentDelete,
  postSocialCommentLike,
  postSocialLike,
  postSocialView,
} from '@/lib/socialApi';

/* v4: every like / view / comment goes through a persistent offline queue.
   Ops are retried until the server acknowledges them (on launch, on foreground,
   on an interval and right after any successful call), so a flaky or blocked
   network can no longer lose an action. Local storage keeps the last known
   server state plus the queue itself. */
const STORAGE_KEY = '@jadidvand_social_v4';
const LEGACY_STORAGE_KEY = '@jadidvand_social_v3';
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

/** A not-yet-acknowledged server operation. */
export type QueuedOp =
  | { t: 'view'; video: number }
  | { t: 'like'; video: number; on: boolean }
  | { t: 'comment'; video: number; localId: string; author: string; text: string }
  | { t: 'comment-like'; video: number; commentId: string; on: boolean }
  | { t: 'comment-delete'; video: number; commentId: string };

interface PersistedSocialState {
  likedVideos: Record<number, boolean>;
  comments: Record<number, VideoComment[]>;
  videoViews: Record<number, number>;
  likeCounts: Record<number, number>;
  viewCounts: Record<number, number>;
  /** Ops the server has not confirmed yet — retried until it does. */
  queue: QueuedOp[];
  /** Keys like `like:508` confirmed by the server at least once. */
  synced: Record<string, true>;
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
  queue: [],
  synced: {},
};

function persist(state: PersistedSocialState) {
  const payload: PersistedSocialState = {
    likedVideos: state.likedVideos,
    comments: state.comments,
    videoViews: state.videoViews,
    likeCounts: state.likeCounts,
    viewCounts: state.viewCounts,
    queue: state.queue,
    synced: state.synced,
  };
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(payload)).catch(() => {});
}

function newDeviceId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `d-${Date.now().toString(36)}-${rand}`;
}

const EMPTY_COMMENTS: VideoComment[] = [];
const RETRY_MS = 15_000;

/* ---------- queue plumbing ---------- */

/** Persist + apply a partial social state in one step. */
function applyState(patch: (s: SocialStore) => Partial<PersistedSocialState>) {
  useSocialStore.setState((s) => {
    const next = patch(s);
    persist({ ...s, ...next });
    return next;
  });
}

function markSynced(key: string) {
  useSocialStore.setState((s) => {
    const next = { synced: { ...s.synced, [key]: true as const } };
    persist({ ...s, ...next });
    return next;
  });
}

/** Add an op to the retry queue (coalescing duplicates) and try to flush. */
function enqueueOp(op: QueuedOp) {
  useSocialStore.setState((s) => {
    let queue = s.queue;
    if (op.t === 'like') {
      // latest state wins for a video
      queue = queue.filter((q) => !(q.t === 'like' && q.video === op.video));
    } else if (op.t === 'view') {
      if (queue.some((q) => q.t === 'view' && q.video === op.video)) return {};
    } else if (op.t === 'comment-like') {
      queue = queue.filter((q) => !(q.t === 'comment-like' && q.commentId === op.commentId));
    } else if (op.t === 'comment-delete') {
      const local = queue.find((q) => q.t === 'comment' && q.localId === op.commentId);
      if (local) {
        // Never sent to the server — dropping the local insert is enough.
        const next = { queue: queue.filter((q) => q !== local) };
        persist({ ...s, ...next });
        return next;
      }
      if (queue.some((q) => q.t === 'comment-delete' && q.commentId === op.commentId)) return {};
    }
    const next = { queue: [...queue, op] };
    persist({ ...s, ...next });
    return next;
  });
  void flushQueue();
}

let flushing = false;
let retryTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleRetry(delay = RETRY_MS) {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = setTimeout(() => {
    retryTimer = null;
    void flushQueue();
  }, delay);
}

/** Run one queued op against the server. Throws on failure. */
async function runOp(op: QueuedOp, device: string): Promise<void> {
  switch (op.t) {
    case 'view': {
      const res = await postSocialView(op.video, device);
      markSynced(`view:${op.video}`);
      applyState((s) => ({ viewCounts: { ...s.viewCounts, [op.video]: res.viewCount } }));
      return;
    }
    case 'like': {
      const res = await postSocialLike(op.video, device, op.on);
      if (op.on) markSynced(`like:${op.video}`);
      applyState((s) => {
        const likedVideos = { ...s.likedVideos };
        if (op.on) likedVideos[op.video] = true;
        else delete likedVideos[op.video];
        return { likedVideos, likeCounts: { ...s.likeCounts, [op.video]: res.likeCount } };
      });
      return;
    }
    case 'comment': {
      const res = await postSocialComment(op.video, device, op.author, op.text);
      applyState((s) => {
        const list = s.comments[op.video] ?? [];
        return {
          comments: {
            ...s.comments,
            [op.video]: list.map((c) => (c.id === op.localId ? res.comment : c)),
          },
        };
      });
      return;
    }
    case 'comment-like': {
      const res = await postSocialCommentLike(op.video, op.commentId, device, op.on);
      applyState((s) => {
        const list = s.comments[op.video];
        if (!list) return {};
        return {
          comments: {
            ...s.comments,
            [op.video]: list.map((c) =>
              c.id === op.commentId ? { ...c, likes: res.likes, liked: res.liked } : c,
            ),
          },
        };
      });
      return;
    }
    case 'comment-delete': {
      await postSocialCommentDelete(op.video, op.commentId, device);
      return;
    }
  }
}

/** Drain the queue in order; stop at the first network failure and retry later. */
async function flushQueue(): Promise<void> {
  if (flushing) return;
  const device = useSocialStore.getState().deviceId;
  if (!device) return;
  flushing = true;
  try {
    for (;;) {
      const op = useSocialStore.getState().queue[0];
      if (!op) break;
      try {
        await runOp(op, device);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (/\(4\d\d\)/.test(msg)) {
          // Permanently rejected (bad payload / unauthorized) — drop it so the
          // queue cannot wedge.
          useSocialStore.setState((s) => {
            const next = { queue: s.queue.filter((q) => q !== op) };
            persist({ ...s, ...next });
            return next;
          });
          continue;
        }
        // Network failure — keep the op and try again shortly.
        scheduleRetry();
        break;
      }
      useSocialStore.setState((s) => {
        const next = { queue: s.queue.filter((q) => q !== op) };
        persist({ ...s, ...next });
        return next;
      });
    }
  } finally {
    flushing = false;
  }
}

let listenersReady = false;
function ensureListeners() {
  if (listenersReady) return;
  listenersReady = true;
  // Retry anything still queued while the app is alive.
  setInterval(() => {
    if (useSocialStore.getState().queue.length) void flushQueue();
  }, 20_000);
  try {
    AppState.addEventListener('change', (s) => {
      if (s === 'active' && useSocialStore.getState().queue.length) void flushQueue();
    });
  } catch {
    // AppState unavailable (e.g. web) — the interval still covers us.
  }
}

export const useSocialStore = create<SocialStore>((set, get) => ({
  ...DEFAULT_STATE,
  hydrated: false,
  deviceId: '',

  hydrate: async () => {
    try {
      const [raw, device] = await Promise.all([
        // Fall back to the v3 blob so existing likes/views migrate over.
        AsyncStorage.getItem(STORAGE_KEY).then((v) =>
          v !== null ? v : AsyncStorage.getItem(LEGACY_STORAGE_KEY),
        ),
        AsyncStorage.getItem(DEVICE_KEY),
      ]);
      let deviceId = device;
      if (!deviceId) {
        deviceId = newDeviceId();
        AsyncStorage.setItem(DEVICE_KEY, deviceId).catch(() => {});
      }
      const base = { deviceId, hydrated: true };
      const parsed = raw ? (JSON.parse(raw) as Partial<PersistedSocialState>) : null;

      const likedVideos =
        parsed?.likedVideos && typeof parsed.likedVideos === 'object' ? parsed.likedVideos : {};
      const videoViews =
        parsed?.videoViews && typeof parsed.videoViews === 'object' ? parsed.videoViews : {};
      const synced =
        parsed?.synced && typeof parsed.synced === 'object' ? parsed.synced : {};

      /* Self-healing: anything we believe locally but the server never
         confirmed is re-queued once (both operations are idempotent). */
      const persistedQueue: QueuedOp[] = Array.isArray(parsed?.queue)
        ? (parsed?.queue as QueuedOp[])
        : [];
      const heals: QueuedOp[] = [];
      for (const key of Object.keys(likedVideos)) {
        const video = Number(key);
        if (likedVideos[video] && Number.isFinite(video) && !synced[`like:${video}`]) {
          heals.push({ t: 'like', video, on: true });
        }
      }
      for (const key of Object.keys(videoViews)) {
        const video = Number(key);
        if (Number.isFinite(video) && !synced[`view:${video}`]) heals.push({ t: 'view', video });
      }

      const queue = [...persistedQueue, ...heals];
      set({
        ...base,
        likedVideos,
        comments:
          parsed?.comments && typeof parsed.comments === 'object' ? parsed.comments : {},
        videoViews,
        likeCounts:
          parsed?.likeCounts && typeof parsed.likeCounts === 'object' ? parsed.likeCounts : {},
        viewCounts:
          parsed?.viewCounts && typeof parsed.viewCounts === 'object' ? parsed.viewCounts : {},
        queue,
        synced,
      });
      persist({ ...get(), ...base, queue, synced });
      ensureListeners();
      if (queue.length) scheduleRetry(1_500);
    } catch {
      // ignore corrupted storage
      set({ hydrated: true });
      ensureListeners();
    }
  },

  fetchVideoSocial: async (videoId) => {
    const { deviceId } = get();
    if (!deviceId) return;
    try {
      const state = await fetchSocialState(videoId, deviceId);
      set((prev) => {
        const queue = prev.queue;
        const pendLike = queue.find(
          (q): q is Extract<QueuedOp, { t: 'like' }> =>
            q.t === 'like' && q.video === videoId,
        );
        const pendView = queue.some((q) => q.t === 'view' && q.video === videoId);
        const pendComments = queue.filter(
          (q): q is Extract<QueuedOp, { t: 'comment' }> =>
            q.t === 'comment' && q.video === videoId,
        );
        const pendDeletes = queue
          .filter((q): q is Extract<QueuedOp, { t: 'comment-delete' }> =>
            q.t === 'comment-delete' && q.video === videoId,
          )
          .map((q) => q.commentId);

        /* Server totals are adjusted for ops it has not confirmed yet, so a
           pending like/view never flickers away while we wait for the network. */
        let likeCount = state.likeCount;
        const likedVideos = { ...prev.likedVideos, [videoId]: state.liked };
        if (pendLike) {
          if (pendLike.on && !state.liked) likeCount += 1;
          if (!pendLike.on && state.liked) likeCount -= 1;
          if (pendLike.on) likedVideos[videoId] = true;
          else delete likedVideos[videoId];
        }
        let viewCount = state.viewCount;
        if (pendView) viewCount += 1;

        let comments = state.comments;
        if (pendDeletes.length) {
          comments = comments.filter((c) => !pendDeletes.includes(c.id));
        }
        if (pendComments.length) {
          const localOnes = (prev.comments[videoId] ?? []).filter((c) =>
            pendComments.some((q) => q.localId === c.id),
          );
          comments = [...localOnes, ...comments];
        }

        const next = {
          likeCounts: { ...prev.likeCounts, [videoId]: Math.max(0, likeCount) },
          viewCounts: { ...prev.viewCounts, [videoId]: Math.max(0, viewCount) },
          likedVideos,
          comments: { ...prev.comments, [videoId]: comments },
        };
        persist({ ...prev, ...next });
        return next;
      });
      // A successful round-trip means the network is back — flush the queue.
      if (get().queue.length) void flushQueue();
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
    const wasLiked = get().likedVideos[videoId] ?? false;
    const on = !wasLiked;
    // Optimistic: flip locally first so the tap feels instant. The queue
    // guarantees the server hears about it eventually.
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
    enqueueOp({ t: 'like', video: videoId, on });
  },

  markVideoViewed: (videoId) => {
    /* Unique real view: counted once per video on this device, never
       re-counted when the user scrolls back to it. The queued op retries
       until the server acknowledges it. */
    if (get().videoViews[videoId]) return;
    set((state) => {
      const next = { ...state.videoViews, [videoId]: 1 };
      persist({ ...state, videoViews: next });
      return { videoViews: next };
    });
    enqueueOp({ t: 'view', video: videoId });
  },

  commentsFor: (videoId) => get().comments[videoId] ?? EMPTY_COMMENTS,

  commentCount: (videoId) => get().comments[videoId]?.length ?? 0,

  addComment: (videoId, text, author) => {
    const clean = text.trim();
    if (!clean) return;
    const authorName = author.trim().slice(0, 40);
    const localId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const local: VideoComment = {
      id: localId,
      text: clean,
      author: authorName,
      createdAt: Date.now(),
      likes: 0,
      liked: false,
    };
    // Optimistic local insert so the comment appears immediately; the queue
    // swaps in the server copy (real id) once the post succeeds.
    set((state) => {
      const next = {
        ...state.comments,
        [videoId]: [local, ...(state.comments[videoId] ?? [])],
      };
      persist({ ...state, comments: next });
      return { comments: next };
    });
    enqueueOp({ t: 'comment', video: videoId, localId, author: authorName, text: clean });
  },

  removeComment: (videoId, commentId) => {
    set((state) => {
      const list = state.comments[videoId];
      if (!list) return {};
      const next = { ...state.comments, [videoId]: list.filter((c) => c.id !== commentId) };
      persist({ ...state, comments: next });
      return { comments: next };
    });
    enqueueOp({ t: 'comment-delete', video: videoId, commentId });
  },

  toggleCommentLike: (videoId, commentId) => {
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
    enqueueOp({ t: 'comment-like', video: videoId, commentId, on });
  },
}));

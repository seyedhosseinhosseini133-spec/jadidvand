import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

/* v2: social counters were reset to zero on request — bumping the key drops
   all previously persisted likes, comments and views (old v1 data ignored). */
const STORAGE_KEY = '@jadidvand_social_v2';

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
}

interface SocialStore extends PersistedSocialState {
  hydrated: boolean;
  hydrate: () => Promise<void>;
  isVideoLiked: (videoId: number) => boolean;
  videoLikeCount: (videoId: number) => number;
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
};

function persist(state: PersistedSocialState) {
  const payload: PersistedSocialState = {
    likedVideos: state.likedVideos,
    comments: state.comments,
    videoViews: state.videoViews,
  };
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(payload)).catch(() => {});
}

const EMPTY_COMMENTS: VideoComment[] = [];

export const useSocialStore = create<SocialStore>((set, get) => ({
  ...DEFAULT_STATE,
  hydrated: false,

  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedSocialState>;
        set({
          likedVideos:
            parsed.likedVideos && typeof parsed.likedVideos === 'object' ? parsed.likedVideos : {},
          comments:
            parsed.comments && typeof parsed.comments === 'object' ? parsed.comments : {},
          videoViews:
            parsed.videoViews && typeof parsed.videoViews === 'object' ? parsed.videoViews : {},
          hydrated: true,
        });
        return;
      }
    } catch {
      // ignore corrupted storage
    }
    set({ hydrated: true });
  },

  isVideoLiked: (videoId) => get().likedVideos[videoId] ?? false,

  videoLikeCount: (videoId) => (get().likedVideos[videoId] ? 1 : 0),

  likeVideo: (videoId) => {
    if (get().likedVideos[videoId]) return;
    set((state) => {
      const next = { ...state.likedVideos, [videoId]: true };
      persist({ ...state, likedVideos: next });
      return { likedVideos: next };
    });
  },

  toggleVideoLike: (videoId) => {
    set((state) => {
      const next = { ...state.likedVideos };
      if (next[videoId]) delete next[videoId];
      else next[videoId] = true;
      persist({ ...state, likedVideos: next });
      return { likedVideos: next };
    });
  },

  markVideoViewed: (videoId) => {
    set((state) => {
      /* Unique real view: counted once per video on this device, never
         re-counted when the user scrolls back to it. No fake baselines. */
      if (state.videoViews[videoId]) return {};
      const next = { ...state.videoViews, [videoId]: 1 };
      persist({ ...state, videoViews: next });
      return { videoViews: next };
    });
  },

  commentsFor: (videoId) => get().comments[videoId] ?? EMPTY_COMMENTS,

  commentCount: (videoId) => get().comments[videoId]?.length ?? 0,

  addComment: (videoId, text, author) => {
    const clean = text.trim();
    if (!clean) return;
    const comment: VideoComment = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      text: clean,
      author: author.trim().slice(0, 40),
      createdAt: Date.now(),
      likes: 0,
      liked: false,
    };
    set((state) => {
      const next = {
        ...state.comments,
        [videoId]: [comment, ...(state.comments[videoId] ?? [])],
      };
      persist({ ...state, comments: next });
      return { comments: next };
    });
  },

  removeComment: (videoId, commentId) => {
    set((state) => {
      const list = state.comments[videoId];
      if (!list) return {};
      const next = { ...state.comments, [videoId]: list.filter((c) => c.id !== commentId) };
      persist({ ...state, comments: next });
      return { comments: next };
    });
  },

  toggleCommentLike: (videoId, commentId) => {
    set((state) => {
      const list = state.comments[videoId];
      if (!list) return {};
      const next = {
        ...state.comments,
        [videoId]: list.map((c) =>
          c.id === commentId
            ? { ...c, liked: !c.liked, likes: Math.max(0, c.likes + (c.liked ? -1 : 1)) }
            : c,
        ),
      };
      persist({ ...state, comments: next });
      return { comments: next };
    });
  },
}));

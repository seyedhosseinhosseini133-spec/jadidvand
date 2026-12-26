import AsyncStorage from '@react-native-async-storage/async-storage';
import { Uniwind } from 'uniwind';
import { create } from 'zustand';

import type { AudioItem, VideoItem } from '@/lib/jadidvandTypes';

const STORAGE_KEY = '@jadidvand_user_state_v1';

export interface HistoryEntry {
  item: AudioItem;
  playedAt: number;
}

interface PersistedUserState {
  themeMode: 'dark' | 'light';
  favoriteAudios: AudioItem[];
  favoriteVideos: VideoItem[];
  history: HistoryEntry[];
  savedPositions: Record<number, number>;
  recentSearches: string[];
  /** Display name the user registers in Settings → Profile. Required to like/comment. */
  profileName: string;
  /** Optional profile photo (file URI on native, data URL on web). */
  profileAvatar: string;
}

interface UserStore extends PersistedUserState {
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setThemeMode: (mode: 'dark' | 'light') => void;
  toggleFavoriteAudio: (audio: AudioItem) => void;
  toggleFavoriteVideo: (video: VideoItem) => void;
  isAudioFavorite: (id: number) => boolean;
  isVideoFavorite: (id: number) => boolean;
  addHistory: (audio: AudioItem) => void;
  clearHistory: () => void;
  savePosition: (audioId: number, seconds: number) => void;
  addRecentSearch: (query: string) => void;
  clearRecentSearches: () => void;
  setProfileName: (name: string) => void;
  setProfileAvatar: (uri: string) => void;
  clearProfileAvatar: () => void;
}

const DEFAULT_STATE: PersistedUserState = {
  themeMode: 'dark',
  favoriteAudios: [],
  favoriteVideos: [],
  history: [],
  savedPositions: {},
  recentSearches: [],
  profileName: '',
  profileAvatar: '',
};

function persist(state: PersistedUserState) {
  const payload: PersistedUserState = {
    themeMode: state.themeMode,
    favoriteAudios: state.favoriteAudios,
    favoriteVideos: state.favoriteVideos,
    history: state.history,
    savedPositions: state.savedPositions,
    recentSearches: state.recentSearches,
    profileName: state.profileName,
    profileAvatar: state.profileAvatar,
  };
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(payload)).catch(() => {});
}

/** Shown whenever a like/comment is blocked because no profile name is set. */
export const PROFILE_GATE_MESSAGE =
  'برای لایک و کامنت ابتدا اسم خود را در بیشتر ← تنظیمات ← پروفایل ثبت کنید';

export const useUserStore = create<UserStore>((set, get) => ({
  ...DEFAULT_STATE,
  hydrated: false,

  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedUserState>;
        const merged: PersistedUserState = {
          themeMode: parsed.themeMode === 'light' ? 'light' : 'dark',
          favoriteAudios: Array.isArray(parsed.favoriteAudios) ? parsed.favoriteAudios : [],
          favoriteVideos: Array.isArray(parsed.favoriteVideos) ? parsed.favoriteVideos : [],
          history: Array.isArray(parsed.history) ? parsed.history : [],
          savedPositions: parsed.savedPositions ?? {},
          recentSearches: Array.isArray(parsed.recentSearches) ? parsed.recentSearches : [],
          profileName: typeof parsed.profileName === 'string' ? parsed.profileName : '',
          profileAvatar: typeof parsed.profileAvatar === 'string' ? parsed.profileAvatar : '',
        };
        Uniwind.setTheme(merged.themeMode);
        set({ ...merged, hydrated: true });
        return;
      }
    } catch {
      // ignore corrupted storage
    }
    Uniwind.setTheme('dark');
    set({ hydrated: true });
  },

  setThemeMode: (mode) => {
    Uniwind.setTheme(mode);
    set((state) => {
      const next = { ...state, themeMode: mode };
      persist(next);
      return { themeMode: mode };
    });
  },

  toggleFavoriteAudio: (audio) => {
    set((state) => {
      const exists = state.favoriteAudios.some((a) => a.id === audio.id);
      const favoriteAudios = exists
        ? state.favoriteAudios.filter((a) => a.id !== audio.id)
        : [audio, ...state.favoriteAudios];
      const next = { ...state, favoriteAudios };
      persist(next);
      return { favoriteAudios };
    });
  },

  toggleFavoriteVideo: (video) => {
    set((state) => {
      const exists = state.favoriteVideos.some((v) => v.id === video.id);
      const favoriteVideos = exists
        ? state.favoriteVideos.filter((v) => v.id !== video.id)
        : [video, ...state.favoriteVideos];
      const next = { ...state, favoriteVideos };
      persist(next);
      return { favoriteVideos };
    });
  },

  isAudioFavorite: (id) => get().favoriteAudios.some((a) => a.id === id),
  isVideoFavorite: (id) => get().favoriteVideos.some((v) => v.id === id),

  addHistory: (audio) => {
    set((state) => {
      const filtered = state.history.filter((h) => h.item.id !== audio.id);
      const history = [{ item: audio, playedAt: Date.now() }, ...filtered].slice(0, 40);
      const next = { ...state, history };
      persist(next);
      return { history };
    });
  },

  clearHistory: () => {
    set((state) => {
      const next = { ...state, history: [] };
      persist(next);
      return { history: [] };
    });
  },

  savePosition: (audioId, seconds) => {
    set((state) => {
      const savedPositions = { ...state.savedPositions, [audioId]: seconds };
      const next = { ...state, savedPositions };
      persist(next);
      return { savedPositions };
    });
  },

  addRecentSearch: (query) => {
    const clean = query.trim();
    if (!clean) return;
    set((state) => {
      const recentSearches = [clean, ...state.recentSearches.filter((q) => q !== clean)].slice(
        0,
        10,
      );
      const next = { ...state, recentSearches };
      persist(next);
      return { recentSearches };
    });
  },

  clearRecentSearches: () => {
    set((state) => {
      const next = { ...state, recentSearches: [] };
      persist(next);
      return { recentSearches: [] };
    });
  },

  setProfileName: (name) => {
    const clean = name.trim().slice(0, 40);
    set((state) => {
      const next = { ...state, profileName: clean };
      persist(next);
      return { profileName: clean };
    });
  },

  setProfileAvatar: (uri) => {
    set((state) => {
      const next = { ...state, profileAvatar: uri };
      persist(next);
      return { profileAvatar: uri };
    });
  },

  clearProfileAvatar: () => {
    set((state) => {
      const next = { ...state, profileAvatar: '' };
      persist(next);
      return { profileAvatar: '' };
    });
  },
}));

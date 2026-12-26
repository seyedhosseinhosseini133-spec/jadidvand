import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { create } from 'zustand';

import { fetchAudioDetail } from '@/lib/jadidvandApi';
import type { AudioItem } from '@/lib/jadidvandTypes';
import { useUserStore } from '@/lib/userStore';

let sharedPlayer: AudioPlayer | null = null;
let pollTimer: ReturnType<typeof setInterval> | null = null;
let audioModeConfigured = false;
let lastSavedAt = 0;

async function ensureAudioMode() {
  if (audioModeConfigured) return;
  audioModeConfigured = true;
  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMix',
    });
  } catch {
    // Web or restricted environments may not support all audio mode flags
  }
}

interface PlayerStore {
  currentTrack: AudioItem | null;
  /** Last non-null track — kept so the mini player can animate out on close. */
  lastTrack: AudioItem | null;
  queue: AudioItem[];
  queueIndex: number;
  isPlaying: boolean;
  isLoading: boolean;
  error: string | null;
  position: number;
  duration: number;
  continuousPlay: boolean;
  repeatOne: boolean;
  shuffle: boolean;
  playTrack: (track: AudioItem, queue?: AudioItem[]) => Promise<void>;
  togglePlayPause: () => void;
  seekTo: (seconds: number) => void;
  skipBy: (deltaSeconds: number) => void;
  playNext: () => Promise<void>;
  playPrevious: () => Promise<void>;
  stopAndClear: () => void;
  toggleContinuousPlay: () => void;
  toggleRepeatOne: () => void;
  toggleShuffle: () => void;
}

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

/** Pick a random queue index that differs from `exclude` (so shuffle never repeats the same track back-to-back). */
function pickRandomIndex(length: number, exclude: number): number {
  if (length <= 1) return 0;
  let idx = Math.floor(Math.random() * length);
  if (idx === exclude) idx = (idx + 1 + Math.floor(Math.random() * (length - 1))) % length;
  return idx;
}

export const usePlayerStore = create<PlayerStore>((set, get) => {
  const startPolling = () => {
    stopPolling();
    pollTimer = setInterval(() => {
      if (!sharedPlayer) return;
      const playing = sharedPlayer.playing;
      const rawCurrent = sharedPlayer.currentTime;
      const rawDuration = sharedPlayer.duration;
      const currentTime = Number.isFinite(rawCurrent) && rawCurrent >= 0 ? rawCurrent : 0;
      const duration = Number.isFinite(rawDuration) && rawDuration > 0 ? rawDuration : 0;
      const state = get();

      // Detect track end
      if (duration > 1 && currentTime >= duration - 0.35 && !playing && state.isPlaying) {
        if (state.repeatOne) {
          void sharedPlayer.seekTo(0);
          sharedPlayer.play();
          set({ position: 0, isPlaying: true });
          return;
        }
        if (state.continuousPlay && (state.shuffle || state.queueIndex < state.queue.length - 1)) {
          void get().playNext();
          return;
        }
        set({ isPlaying: false, position: duration });
        return;
      }

      if (
        Math.abs(currentTime - state.position) >= 0.25 ||
        Math.abs(duration - state.duration) >= 0.5 ||
        playing !== state.isPlaying
      ) {
        set({
          position: currentTime,
          duration: duration > 0 ? duration : state.duration,
          isPlaying: playing,
        });
      }

      // Persist playback position every 5 seconds
      const now = Date.now();
      if (state.currentTrack && currentTime > 2 && now - lastSavedAt > 5000) {
        lastSavedAt = now;
        useUserStore.getState().savePosition(state.currentTrack.id, currentTime);
      }
    }, 350);
  };

  return {
    currentTrack: null,
    lastTrack: null,
    queue: [],
    queueIndex: -1,
    isPlaying: false,
    isLoading: false,
    error: null,
    position: 0,
    duration: 0,
    continuousPlay: true,
    repeatOne: false,
    shuffle: false,

    playTrack: async (track, queue) => {
      const currentState = get();
      // If same track is already loaded, just toggle play/pause
      if (currentState.currentTrack?.id === track.id && sharedPlayer && !currentState.error) {
        if (sharedPlayer.playing) {
          sharedPlayer.pause();
          set({ isPlaying: false });
        } else {
          sharedPlayer.play();
          set({ isPlaying: true });
        }
        return;
      }

      const nextQueue = queue && queue.length > 0 ? queue : [track];
      const nextIndex = Math.max(
        0,
        nextQueue.findIndex((item) => item.id === track.id),
      );

      set({
        currentTrack: track,
        lastTrack: track,
        queue: nextQueue,
        queueIndex: nextIndex,
        isLoading: true,
        isPlaying: false,
        error: null,
        position: 0,
        duration: 0,
      });

      try {
        await ensureAudioMode();

        let audioUrl = track.audioUrl;
        let resolvedTrack = track;

        if (!audioUrl) {
          const detail = await fetchAudioDetail(track.id);
          audioUrl = detail.audioUrl;
          resolvedTrack = {
            ...track,
            audioUrl,
            thumbnail: detail.thumbnail || track.thumbnail,
          };
        }

        if (!audioUrl) {
          set({
            isLoading: false,
            error: 'لینک فایل صوتی برای این اثر در سایت در دسترس نیست.',
          });
          return;
        }

        if (sharedPlayer) {
          try {
            sharedPlayer.pause();
            sharedPlayer.release();
          } catch {
            // ignore release error
          }
          sharedPlayer = null;
        }

        const player = createAudioPlayer({ uri: audioUrl });
        sharedPlayer = player;

        // Restore saved position if available
        const savedPos = useUserStore.getState().savedPositions[track.id];
        if (savedPos && savedPos > 3) {
          setTimeout(() => {
            if (sharedPlayer === player && player.duration > savedPos + 5) {
              void player.seekTo(savedPos);
            }
          }, 600);
        }

        player.play();
        useUserStore.getState().addHistory(resolvedTrack);

        set({
          currentTrack: resolvedTrack,
          lastTrack: resolvedTrack,
          isLoading: false,
          isPlaying: true,
          error: null,
        });
        startPolling();
      } catch (err) {
        set({
          isLoading: false,
          isPlaying: false,
          error: err instanceof Error ? err.message : 'خطا در پخش فایل صوتی',
        });
      }
    },

    togglePlayPause: () => {
      if (!sharedPlayer) return;
      if (sharedPlayer.playing) {
        sharedPlayer.pause();
        const track = get().currentTrack;
        if (track) {
          useUserStore.getState().savePosition(track.id, sharedPlayer.currentTime || 0);
        }
        set({ isPlaying: false });
      } else {
        sharedPlayer.play();
        set({ isPlaying: true });
      }
    },

    seekTo: (seconds) => {
      if (!sharedPlayer) return;
      if (!Number.isFinite(seconds)) return;
      const rawDur = sharedPlayer.duration;
      const dur = Number.isFinite(rawDur) && rawDur > 0 ? rawDur : (Number.isFinite(get().duration) && get().duration > 0 ? get().duration : 0);
      const clamped = Math.max(0, dur > 0 ? Math.min(seconds, dur) : seconds);
      if (!Number.isFinite(clamped)) return;
      try {
        void sharedPlayer.seekTo(clamped);
      } catch {
        // ignore seek failures on web/native edge cases
      }
      set({ position: clamped });
    },

    skipBy: (deltaSeconds) => {
      if (!Number.isFinite(deltaSeconds)) return;
      const rawCurrent = sharedPlayer?.currentTime;
      const current = Number.isFinite(rawCurrent) ? (rawCurrent as number) : get().position;
      get().seekTo((Number.isFinite(current) ? current : 0) + deltaSeconds);
    },

    playNext: async () => {
      const { queue, queueIndex, shuffle } = get();
      if (queue.length === 0) return;
      if (shuffle) {
        // تکرار تصادفی: انتخاب یک مداحی تصادفی از لیست (بدون تکرار پشت‌سرهم)
        const idx = pickRandomIndex(queue.length, queueIndex);
        await get().playTrack(queue[idx], queue);
        return;
      }
      const nextIndex = queueIndex + 1;
      if (nextIndex < queue.length) {
        await get().playTrack(queue[nextIndex], queue);
      }
    },

    playPrevious: async () => {
      const { queue, queueIndex, position, shuffle } = get();
      if (position > 4 && sharedPlayer) {
        get().seekTo(0);
        return;
      }
      if (queue.length === 0) return;
      if (shuffle) {
        const idx = pickRandomIndex(queue.length, queueIndex);
        await get().playTrack(queue[idx], queue);
        return;
      }
      const prevIndex = queueIndex - 1;
      if (prevIndex >= 0) {
        await get().playTrack(queue[prevIndex], queue);
      }
    },

    stopAndClear: () => {
      stopPolling();
      if (sharedPlayer) {
        try {
          sharedPlayer.pause();
          sharedPlayer.release();
        } catch {
          // ignore
        }
        sharedPlayer = null;
      }
      set({
        currentTrack: null,
        isPlaying: false,
        isLoading: false,
        position: 0,
        duration: 0,
        error: null,
      });
    },

    toggleContinuousPlay: () => set((s) => ({ continuousPlay: !s.continuousPlay })),
    toggleRepeatOne: () => set((s) => ({ repeatOne: !s.repeatOne })),
    toggleShuffle: () => set((s) => ({ shuffle: !s.shuffle })),
  };
});

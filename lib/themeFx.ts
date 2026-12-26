import { create } from 'zustand';

/**
 * Non-persisted FX bus for the day/night theme transition.
 * The theme button reports where it was tapped; <ThemeWipe /> blooms
 * a red ripple from that point while the palette flips underneath.
 */
interface ThemeFxState {
  /** Increments on every switch so the wipe can restart. */
  token: number;
  toDark: boolean;
  origin: { x: number; y: number } | null;
  fire: (origin: { x: number; y: number } | null, toDark: boolean) => void;
}

export const useThemeFx = create<ThemeFxState>((set) => ({
  token: 0,
  toDark: true,
  origin: null,
  fire: (origin, toDark) =>
    set((s) => ({ token: s.token + 1, origin, toDark })),
}));

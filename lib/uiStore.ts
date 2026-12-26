import { create } from 'zustand';

export interface ToastMessage {
  /** Changes on every call so the pill re-enters even for the same text. */
  id: number;
  text: string;
}

interface UiStore {
  toast: ToastMessage | null;
  showToast: (text: string) => void;
  clearToast: () => void;
}

/**
 * Tiny global toast used to explain blocked actions (e.g. liking before a
 * profile name is registered). Rendered once by <AppToast /> in the root layout.
 */
export const useUiStore = create<UiStore>((set) => ({
  toast: null,
  showToast: (text) => set({ toast: { id: Date.now(), text } }),
  clearToast: () => set({ toast: null }),
}));

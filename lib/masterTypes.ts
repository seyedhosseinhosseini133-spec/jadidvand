export type MasterItemType = 'audio' | 'video' | 'poster';

export interface MasterItem {
  /** Stable string id coming from the scraper (unique per source+type+url). */
  id: string;
  type: MasterItemType;
  title: string;
  mediaUrl: string;
  poster?: string;
  pageUrl?: string;
  source: string;
}

export interface MasterCounts {
  audio: number;
  video: number;
  poster: number;
}

export interface MasterMaddahSummary {
  slug: string;
  name: string;
  counts: MasterCounts;
  sources: string[];
  total: number;
}

export interface MasterCatalogIndex {
  generatedAt: string;
  maddahs: MasterMaddahSummary[];
}

export interface MasterMaddahFile {
  slug: string;
  name: string;
  generatedAt: string;
  items: MasterItem[];
}

export const MASTER_SOURCE_LABELS: Record<string, string> = {
  jadidvand: 'جدیدوند',
  yebor: 'یبر',
  maddahionline: 'مداحی آنلاین',
  kashoob: 'کآشوب',
  navaapp: 'نوا',
  neynava: 'رادیو نینوا',
};

export function masterSourceLabel(source: string): string {
  return MASTER_SOURCE_LABELS[source] ?? source;
}

export const MASTER_TYPE_LABELS: Record<MasterItemType, string> = {
  audio: 'صوت',
  video: 'ویدیو',
  poster: 'پوستر',
};

/** Deterministic numeric id so catalog tracks can reuse the existing player store. */
export function masterTrackId(item: MasterItem): number {
  let hash = 0;
  const key = `${item.source}:${item.id}`;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return hash % 1000000000;
}

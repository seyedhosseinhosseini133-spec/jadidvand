export interface AudioItem {
  id: number;
  title: string;
  style: string;
  thumbnail: string;
  audioUrl: string | null;
  pageUrl: string;
}

export interface VideoItem {
  id: number;
  title: string;
  style: string;
  thumbnail: string;
  pageUrl: string;
}

export interface CeremonyItem {
  id: number;
  title: string;
  date: string;
  poster: string;
  pageUrl: string;
}

export interface FeaturedBanner {
  id: number;
  title: string;
  image: string;
}

export interface PosterItem {
  title: string;
  image: string;
}

export interface OccasionOption {
  id: string;
  label: string;
}

export interface PaginationInfo {
  currentPage: number;
  totalPages: number;
  hasPrev: boolean;
  hasNext: boolean;
}

export interface HomePayload {
  siteName: string;
  tagline: string;
  about: string;
  heroImage: string;
  featuredBanners: FeaturedBanner[];
  posters: PosterItem[];
  latestAudios: AudioItem[];
  latestVideos: VideoItem[];
  latestCeremonies: CeremonyItem[];
}

export interface AudiosPayload {
  items: AudioItem[];
  occasions: OccasionOption[];
  updatedAt: string | null;
  pagination: PaginationInfo;
}

export interface VideosPayload {
  items: VideoItem[];
  occasions: OccasionOption[];
  updatedAt: string | null;
  pagination: PaginationInfo;
}

export interface CeremoniesPayload {
  items: CeremonyItem[];
  pagination: PaginationInfo;
}

export interface AudioDetail {
  id: number;
  title: string;
  style: string;
  thumbnail: string;
  audioUrl: string | null;
  ceremony: { id: number; title: string } | null;
  prevId: number | null;
  nextId: number | null;
  lyrics: string | null;
  pageUrl: string;
}

export interface VideoQuality {
  label: string;
  url: string;
}

export interface VideoDetail {
  id: number;
  title: string;
  style: string;
  thumbnail: string;
  videoUrl: string | null;
  qualities: VideoQuality[];
  ceremony: { id: number; title: string } | null;
  lyrics: string | null;
  relatedVideos: VideoItem[];
  pageUrl: string;
}

export interface CeremonyDetail {
  id: number;
  title: string;
  date: string;
  poster: string;
  audios: AudioItem[];
  videos: VideoItem[];
  pageUrl: string;
}

export interface SearchPayload {
  audios: AudioItem[];
  videos: VideoItem[];
  query: string;
  source?: string;
}

export interface SocialLink {
  name: string;
  key: string;
  url: string;
}

export interface BioPayload {
  title: string;
  subtitle: string;
  avatar: string;
  website: string;
  bioUrl: string;
  about: string;
  socials: SocialLink[];
}

export const STYLE_FILTERS = [
  { key: '', label: 'همه' },
  { key: 'shoore', label: 'شور' },
  { key: 'zamineh', label: 'زمینه' },
  { key: 'rozeh', label: 'روضه' },
  { key: 'namahanag', label: 'نماهنگ' },
  { key: 'zekr', label: 'ذکر و رجز' },
  { key: 'shoorend', label: 'شورپایانی' },
] as const;

export const ORDER_OPTIONS = [
  { key: 'newest', label: 'جدیدترین' },
  { key: 'oldest', label: 'قدیمی‌ترین' },
] as const;

export const AUDIO_PAGE_SIZES = [50, 100, 150, 200] as const;
export const CEREMONY_PAGE_SIZES = [5, 10, 20, 30, 50] as const;

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '۰۰:۰۰';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return toPersianDigits(formatted);
}

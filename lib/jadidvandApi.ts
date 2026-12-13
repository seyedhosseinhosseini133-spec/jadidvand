import AsyncStorage from '@react-native-async-storage/async-storage';

import { bilt } from '@/lib/bilt';
import type {
  AudioDetail,
  AudiosPayload,
  BioPayload,
  CeremoniesPayload,
  CeremonyDetail,
  HomePayload,
  SearchPayload,
  VideoDetail,
  VideosPayload,
} from '@/lib/jadidvandTypes';

const CACHE_PREFIX = '@jadidvand_cache_v1:';

async function invokeApi<T>(
  body: Record<string, string | number | undefined>,
  cacheKey?: string,
): Promise<T> {
  const cleanBody: Record<string, string> = {};
  for (const [k, v] of Object.entries(body)) {
    if (v !== undefined && v !== '') {
      cleanBody[k] = String(v);
    }
  }

  try {
    const { data, error } = await bilt.functions.invoke<T>('jadidvand-api', {
      body: cleanBody,
    });

    if (error || !data) {
      throw new Error(error?.message || 'خطا در دریافت اطلاعات از پایگاه جدیدوند');
    }

    if (typeof data === 'object' && data !== null && 'error' in data) {
      throw new Error(String((data as Record<string, unknown>).error));
    }

    if (cacheKey) {
      AsyncStorage.setItem(`${CACHE_PREFIX}${cacheKey}`, JSON.stringify(data)).catch(() => {});
    }

    return data;
  } catch (err) {
    if (cacheKey) {
      const cached = await AsyncStorage.getItem(`${CACHE_PREFIX}${cacheKey}`).catch(() => null);
      if (cached) {
        try {
          return JSON.parse(cached) as T;
        } catch {
          // ignore corrupted cache
        }
      }
    }
    throw err instanceof Error
      ? err
      : new Error('امکان برقراری ارتباط با سایت جدیدوند وجود ندارد.');
  }
}

export function fetchHome(): Promise<HomePayload> {
  return invokeApi<HomePayload>({ action: 'home' }, 'home');
}

export function fetchAudios(params: {
  page?: number;
  pageSize?: number;
  order?: string;
  style?: string;
  occasion?: string;
}): Promise<AudiosPayload> {
  const key = `audios:${params.page ?? 1}:${params.pageSize ?? 50}:${params.order ?? 'newest'}:${params.style ?? ''}:${params.occasion ?? ''}`;
  return invokeApi<AudiosPayload>(
    {
      action: 'audios',
      page: params.page ?? 1,
      page_size: params.pageSize ?? 50,
      order: params.order ?? 'newest',
      style: params.style,
      occasion: params.occasion,
    },
    key,
  );
}

export function fetchVideos(params: {
  page?: number;
  pageSize?: number;
  order?: string;
  style?: string;
  occasion?: string;
}): Promise<VideosPayload> {
  const key = `videos:${params.page ?? 1}:${params.pageSize ?? 50}:${params.order ?? 'newest'}:${params.style ?? ''}:${params.occasion ?? ''}`;
  return invokeApi<VideosPayload>(
    {
      action: 'videos',
      page: params.page ?? 1,
      page_size: params.pageSize ?? 50,
      order: params.order ?? 'newest',
      style: params.style,
      occasion: params.occasion,
    },
    key,
  );
}

export function fetchCeremonies(params: {
  page?: number;
  pageSize?: number;
}): Promise<CeremoniesPayload> {
  const key = `ceremonies:${params.page ?? 1}:${params.pageSize ?? 10}`;
  return invokeApi<CeremoniesPayload>(
    {
      action: 'ceremonies',
      page: params.page ?? 1,
      page_size: params.pageSize ?? 10,
    },
    key,
  );
}

export function fetchAudioDetail(id: number): Promise<AudioDetail> {
  return invokeApi<AudioDetail>({ action: 'audio_detail', id }, `audio:${id}`);
}

export function fetchVideoDetail(id: number): Promise<VideoDetail> {
  return invokeApi<VideoDetail>({ action: 'video_detail', id }, `video:${id}`);
}

export function fetchCeremonyDetail(id: number): Promise<CeremonyDetail> {
  return invokeApi<CeremonyDetail>({ action: 'ceremony_detail', id }, `ceremony:${id}`);
}

export function searchArchive(q: string): Promise<SearchPayload> {
  return invokeApi<SearchPayload>({ action: 'search', q });
}

export function fetchBio(): Promise<BioPayload> {
  return invokeApi<BioPayload>({ action: 'bio' }, 'bio');
}

export async function clearApiCache(): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  const cacheKeys = keys.filter((k) => k.startsWith(CACHE_PREFIX));
  if (cacheKeys.length > 0) {
    await AsyncStorage.multiRemove(cacheKeys);
  }
}

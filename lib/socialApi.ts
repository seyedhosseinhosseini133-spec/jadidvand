/**
 * Thin HTTP client for the shared social counters.
 *
 * Backend: Cloudflare Worker `jadidvand-social` (D1/SQLite) — likes, views and
 * comments are aggregated server-side, so every phone sees the same numbers.
 * Every device identifies itself with an anonymous per-device id; there are
 * no user accounts.
 */

const BASE = process.env.EXPO_PUBLIC_SOCIAL_URL ?? '';
const KEY = process.env.EXPO_PUBLIC_SOCIAL_KEY ?? '';

export interface ServerComment {
  id: string;
  text: string;
  author: string;
  createdAt: number;
  likes: number;
  liked: boolean;
}

export interface SocialState {
  video: number;
  likeCount: number;
  liked: boolean;
  viewCount: number;
  viewed: boolean;
  comments: ServerComment[];
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  if (!BASE) throw new Error('social backend not configured');
  /* Abort hung requests: on a blocked/flaky network fetch can otherwise sit
     for minutes and stall the offline retry queue. */
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method: init?.method,
      body: init?.body,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'X-App-Key': KEY,
      },
    });
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) throw new Error(`social request failed (${res.status})`);
  const data: unknown = await res.json();
  if (data && typeof data === 'object' && 'error' in data) {
    throw new Error(String((data as { error: unknown }).error));
  }
  return data as T;
}

export function fetchSocialState(video: number, device: string): Promise<SocialState> {
  return call<SocialState>(`/state?video=${video}&device=${encodeURIComponent(device)}`);
}

export function postSocialLike(
  video: number,
  device: string,
  on: boolean,
): Promise<{ likeCount: number; liked: boolean }> {
  return call('/like', { method: 'POST', body: JSON.stringify({ video, device, on }) });
}

export function postSocialView(
  video: number,
  device: string,
): Promise<{ viewCount: number; viewed: boolean }> {
  return call('/view', { method: 'POST', body: JSON.stringify({ video, device }) });
}

export function postSocialComment(
  video: number,
  device: string,
  author: string,
  text: string,
): Promise<{ comment: ServerComment }> {
  return call('/comment', { method: 'POST', body: JSON.stringify({ video, device, author, text }) });
}

export function postSocialCommentLike(
  video: number,
  commentId: string,
  device: string,
  on: boolean,
): Promise<{ likes: number; liked: boolean }> {
  // The worker validates `video` on every POST — including comment routes.
  return call('/comment-like', { method: 'POST', body: JSON.stringify({ video, commentId, device, on }) });
}

export function postSocialCommentDelete(
  video: number,
  commentId: string,
  device: string,
): Promise<{ ok: true }> {
  return call('/comment-delete', { method: 'POST', body: JSON.stringify({ video, commentId, device }) });
}

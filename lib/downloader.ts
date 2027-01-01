import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

export type DownloadResult = 'saved' | 'opened';

const EXT_RE = /\.([A-Za-z0-9]{2,5})(?:[?#]|$)/;

function extensionFor(url: string, fallback: string): string {
  try {
    const withoutQuery = url.split(/[?#]/)[0];
    const match = EXT_RE.exec(withoutQuery);
    if (match && match[1].length <= 5) return match[1].toLowerCase();
  } catch {
    // fall through to the fallback extension
  }
  return fallback;
}

function baseNameFor(title: string, url: string, fallbackExt: string): string {
  const cleaned = String(title || '')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
  const ext = extensionFor(url, fallbackExt);
  return `${cleaned || 'jadidvand'}.${ext}`;
}

/**
 * Download a media file:
 *  - web: real file download via a blob (falls back to opening the file in a
 *    new tab when the origin blocks cross-origin blob reads);
 *  - Android/iOS: saves into the app documents folder and opens the system
 *    share sheet so the user can store it on the device.
 */
export async function downloadMedia(
  url: string,
  title: string,
  fallbackExt = 'mp3',
): Promise<DownloadResult> {
  const fileName = baseNameFor(title, url, fallbackExt);

  if (Platform.OS === 'web') {
    /* Open the fallback tab synchronously — still inside the user gesture —
       then either close it (blob download worked) or point it at the file
       (CORS blocked the blob read). Doing this after `await` would be
       blocked as a popup. */
    let popup: Window | null = null;
    try {
      popup = window.open('about:blank', '_blank');
    } catch {
      popup = null;
    }

    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const href = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = href;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(href), 8000);
      try {
        popup?.close();
      } catch {
        // nothing to clean up
      }
      return 'saved';
    } catch {
      if (popup && !popup.closed) {
        try {
          popup.location.replace(url);
          popup.focus();
        } catch {
          // fall through to the anchor below
        }
        return 'opened';
      }
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.target = '_blank';
      anchor.rel = 'noopener';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      return 'opened';
    }
  }

  try {
    const dir = new Directory(Paths.document, 'jadidvand');
    if (!dir.exists) dir.create({ idempotent: true });
    const destination = new File(dir, `${Date.now()}-${fileName}`);
    const saved = await File.downloadFileAsync(url, destination);
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(saved.uri, { dialogTitle: fileName });
    }
    return 'saved';
  } catch {
    // Last resort on native: hand the URL to the system browser/downloader.
    try {
      const { Linking } = await import('react-native');
      await Linking.openURL(url);
    } catch {
      // nothing else we can do
    }
    return 'opened';
  }
}

export function downloadFallbackExt(type: 'audio' | 'video' | 'poster'): string {
  if (type === 'video') return 'mp4';
  if (type === 'poster') return 'jpg';
  return 'mp3';
}

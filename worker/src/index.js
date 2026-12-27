/**
 * Jadidvand social backend — likes / views / comments shared by every device.
 *
 * Deployed on Cloudflare Workers with a D1 (SQLite) database, so a like made
 * on one phone shows up on the other one. Every row is keyed by an anonymous
 * per-device id (generated once on the phone); there are no user accounts.
 *
 * Auth: X-App-Key header must match the APP_KEY secret (publishable-grade,
 * it ships inside the app bundle — same threat model as an anon key).
 */

const MAX_TEXT = 500;
const MAX_AUTHOR = 40;
const MAX_DEVICE = 64;
const MAX_COMMENTS = 300;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-App-Key',
  'Access-Control-Max-Age': '86400',
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS },
  });
}

function bad(message, status = 400) {
  return json({ error: message }, status);
}

function asInt(value) {
  const n = Number.parseInt(String(value ?? ''), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function cleanStr(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

async function readBody(request) {
  try {
    const body = await request.json();
    return body && typeof body === 'object' ? body : {};
  } catch {
    return {};
  }
}

async function handle(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS });
  }

  if (path === '/health') {
    return json({ ok: true, service: 'jadidvand-social' });
  }

  // Shared app key — keeps random internet traffic out.
  const key = request.headers.get('X-App-Key') || '';
  if (!env.APP_KEY || key !== env.APP_KEY) {
    return bad('unauthorized', 401);
  }

  const db = env.DB;

  if (request.method === 'GET' && path === '/state') {
    const video = asInt(url.searchParams.get('video'));
    const device = cleanStr(url.searchParams.get('device'), MAX_DEVICE);
    if (!video) return bad('bad video');

    const [likesRow, likedRow, viewsRow, viewedRow, comments] = await Promise.all([
      db.prepare('SELECT COUNT(*) AS n FROM likes WHERE video_id = ?').bind(video).first(),
      device
        ? db
            .prepare('SELECT 1 AS x FROM likes WHERE video_id = ? AND device = ?')
            .bind(video, device)
            .first()
        : Promise.resolve(null),
      db.prepare('SELECT COUNT(*) AS n FROM views WHERE video_id = ?').bind(video).first(),
      device
        ? db
            .prepare('SELECT 1 AS x FROM views WHERE video_id = ? AND device = ?')
            .bind(video, device)
            .first()
        : Promise.resolve(null),
      db
        .prepare(
          'SELECT id, text, author, created_at FROM comments WHERE video_id = ? ORDER BY created_at DESC LIMIT ?',
        )
        .bind(video, MAX_COMMENTS)
        .all(),
    ]);

    const list = comments.results || [];
    let likedSet = new Set();
    if (device && list.length) {
      const placeholders = list.map(() => '?').join(',');
      const rows = await db
        .prepare(
          `SELECT comment_id FROM comment_likes WHERE device = ? AND comment_id IN (${placeholders})`,
        )
        .bind(device, ...list.map((c) => c.id))
        .all();
      likedSet = new Set((rows.results || []).map((r) => r.comment_id));
    }

    // Aggregate like counts for the returned comments in one extra query.
    let likeCounts = new Map();
    if (list.length) {
      const placeholders = list.map(() => '?').join(',');
      const rows = await db
        .prepare(
          `SELECT comment_id, COUNT(*) AS n FROM comment_likes WHERE comment_id IN (${placeholders}) GROUP BY comment_id`,
        )
        .bind(...list.map((c) => c.id))
        .all();
      likeCounts = new Map((rows.results || []).map((r) => [r.comment_id, r.n]));
    }

    return json({
      video,
      likeCount: likesRow?.n ?? 0,
      liked: Boolean(likedRow),
      viewCount: viewsRow?.n ?? 0,
      viewed: Boolean(viewedRow),
      comments: list.map((c) => ({
        id: c.id,
        text: c.text,
        author: c.author,
        createdAt: c.created_at,
        likes: likeCounts.get(c.id) ?? 0,
        liked: likedSet.has(c.id),
      })),
    });
  }

  if (request.method !== 'POST') return bad('not found', 404);

  const body = await readBody(request);
  const video = asInt(body.video);
  const device = cleanStr(body.device, MAX_DEVICE);
  if (!video) return bad('bad video');
  if (!device) return bad('bad device');

  if (path === '/like') {
    const on = Boolean(body.on);
    if (on) {
      await db
        .prepare('INSERT OR IGNORE INTO likes (video_id, device, created_at) VALUES (?, ?, ?)')
        .bind(video, device, Date.now())
        .run();
    } else {
      await db
        .prepare('DELETE FROM likes WHERE video_id = ? AND device = ?')
        .bind(video, device)
        .run();
    }
    const row = await db
      .prepare('SELECT COUNT(*) AS n FROM likes WHERE video_id = ?')
      .bind(video)
      .first();
    return json({ ok: true, likeCount: row?.n ?? 0, liked: on });
  }

  if (path === '/view') {
    await db
      .prepare('INSERT OR IGNORE INTO views (video_id, device, created_at) VALUES (?, ?, ?)')
      .bind(video, device, Date.now())
      .run();
    const row = await db
      .prepare('SELECT COUNT(*) AS n FROM views WHERE video_id = ?')
      .bind(video)
      .first();
    return json({ ok: true, viewCount: row?.n ?? 0, viewed: true });
  }

  if (path === '/comment') {
    const text = cleanStr(body.text, MAX_TEXT);
    const author = cleanStr(body.author, MAX_AUTHOR) || 'کاربر';
    if (!text) return bad('empty text');
    const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    const createdAt = Date.now();
    await db
      .prepare(
        'INSERT INTO comments (id, video_id, device, author, text, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .bind(id, video, device, author, text, createdAt)
      .run();
    return json({
      ok: true,
      comment: { id, text, author, createdAt, likes: 0, liked: false },
    });
  }

  if (path === '/comment-like') {
    const commentId = cleanStr(body.commentId, 64);
    if (!commentId) return bad('bad comment');
    const on = Boolean(body.on);
    if (on) {
      await db
        .prepare('INSERT OR IGNORE INTO comment_likes (comment_id, device) VALUES (?, ?)')
        .bind(commentId, device)
        .run();
    } else {
      await db
        .prepare('DELETE FROM comment_likes WHERE comment_id = ? AND device = ?')
        .bind(commentId, device)
        .run();
    }
    const row = await db
      .prepare('SELECT COUNT(*) AS n FROM comment_likes WHERE comment_id = ?')
      .bind(commentId)
      .first();
    return json({ ok: true, likes: row?.n ?? 0, liked: on });
  }

  if (path === '/comment-delete') {
    const commentId = cleanStr(body.commentId, 64);
    if (!commentId) return bad('bad comment');
    // Only the author's own device may delete a comment.
    await db
      .prepare('DELETE FROM comments WHERE id = ? AND device = ?')
      .bind(commentId, device)
      .run();
    return json({ ok: true });
  }

  return bad('not found', 404);
}

export default {
  async fetch(request, env) {
    try {
      return await handle(request, env);
    } catch (err) {
      return json({ error: 'server error', detail: String(err) }, 500);
    }
  },
};

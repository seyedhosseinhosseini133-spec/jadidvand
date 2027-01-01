#!/usr/bin/env node
/**
 * Master catalog scraper — builds `public/catalog/*.json` for the «مداحین»
 * section of the app (18 maddahs aggregated from 6 sites).
 *
 *   node tools/scrape-master.mjs
 *   SCRAPE_SOURCES=neynava,kashoob node tools/scrape-master.mjs
 *
 * Output:
 *   public/catalog/index.json        — summary (name, counts, sources)
 *   public/catalog/<slug>.json       — full item list per maddah
 *
 * Item shape:
 *   { id, type: 'audio'|'video'|'poster', title, mediaUrl, poster?, pageUrl?, source }
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '..', 'public', 'catalog');

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

const SOURCES = (process.env.SCRAPE_SOURCES || 'jadidvand,yebor,maddahionline,kashoob,navaapp,neynava')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

/** Per source / per maddah caps — keeps requests and payload size sane. */
const LIMITS = {
  audio: 60,
  video: 30,
  poster: 30,
  videoDetailFetches: 12, // kashoob needs one detail fetch per video
};

/* ------------------------------------------------------------------ */
/* Targets (the 18 required maddahs)                                    */
/* ------------------------------------------------------------------ */

const TARGETS = [
  { slug: 'amir-hossein-hazrati', name: 'امیر حسین حضرتی', aliases: ['امیر حسین حضرتی'] },
  { slug: 'ehsan-lotfi', name: 'احسان لطفی', aliases: ['احسان لطفی'] },
  { slug: 'hossein-sotoodeh', name: 'حسین ستوده', aliases: ['حسین ستوده'] },
  { slug: 'mohammad-reza-fotoohi', name: 'محمد رضا فتوحی', aliases: ['محمدرضا فتوحی'] },
  { slug: 'morteza-yebornejad', name: 'مرتضی یبر نژاد', aliases: ['مرتضی یبرنژاد', 'مرتضی یبر'] },
  { slug: 'payam-kiani', name: 'پیام کیانی', aliases: ['پیام کیانی'] },
  { slug: 'hossein-taheri', name: 'حسین طاهری', aliases: ['حسین طاهری'] },
  { slug: 'mahdi-rasouli', name: 'مهدی رسولی', aliases: ['مهدی رسولی'] },
  { slug: 'nerman-panahi', name: 'نرمان پناهی', aliases: ['نریمان پناهی', 'نرمان پناهی'] },
  { slug: 'hasan-ataei', name: 'حسن عطایی', aliases: ['حسن عطایی'] },
  { slug: 'mohammad-reza-jadidvand', name: 'محمد رضا جدیدوند', aliases: ['محمدرضا جدیدوند'] },
  { slug: 'mohammad-hossein-hadadian', name: 'محمد حسین حدادیان', aliases: ['محمدرضا حدادیان'] },
  { slug: 'mohammad-reza-nasiri', name: 'محمد رضا ناصری', aliases: ['محمدرضا ناصری'] },
  { slug: 'ali-pourkaveh', name: 'علی پورکاوه', aliases: ['علی پورکاوه'] },
  { slug: 'amin-ghadim', name: 'امین قدیم', aliases: ['امین قدیم'] },
  { slug: 'ali-panahi', name: 'علی پناهی', aliases: ['علی پناهی'] },
  { slug: 'sayed-amir-hossein-hosseini', name: 'سید امیر حسین حسینی', aliases: ['سید امیر حسینی', 'امیر حسین حسینی'] },
  { slug: 'haj-mansour-arzi', name: 'حاج منصور عرضی', aliases: ['منصور عرضی', 'منصور ارضی', 'حاج منصور ارضی'] },
];

/* ------------------------------------------------------------------ */
/* Small utilities                                                      */
/* ------------------------------------------------------------------ */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchText(url, { retries = 3, timeout = 25000, headers = {} } = {}) {
  let lastErr;
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeout);
      const res = await fetch(url, {
        redirect: 'follow',
        headers: {
          'user-agent': UA,
          accept: 'text/html,application/json,*/*;q=0.8',
          'accept-language': 'fa-IR,fa;q=0.9,en;q=0.8',
          ...headers,
        },
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (!res.ok) {
        const err = new Error(`HTTP ${res.status} for ${url}`);
        err.status = res.status;
        throw err;
      }
      return await res.text();
    } catch (err) {
      lastErr = err;
      if (err && err.status && err.status >= 400 && err.status < 500 && err.status !== 429) {
        throw err; // permanent client error — no point retrying
      }
      await sleep(500 * (attempt + 1) + Math.random() * 400);
    }
  }
  throw lastErr;
}

async function fetchJSON(url, opts) {
  const text = await fetchText(url, opts);
  return JSON.parse(text);
}

async function pool(items, limit, worker) {
  const results = Array.from({ length: items.length });
  let cursor = 0;
  const runners = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      try {
        results[idx] = await worker(items[idx], idx);
      } catch (err) {
        results[idx] = { __error: String(err && err.message ? err.message : err) };
      }
    }
  });
  await Promise.all(runners);
  return results;
}

const NAMED_ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '—', ndash: '–',
  hellip: '…', laquo: '«', raquo: '»',
};

function decodeEntities(input) {
  if (!input) return '';
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&([a-zA-Z]+);/g, (m, name) => NAMED_ENTITIES[name] ?? m);
}

function stripTags(html) {
  return decodeEntities(String(html).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function uniqBy(arr, keyFn) {
  const seen = new Set();
  const out = [];
  for (const item of arr) {
    const key = keyFn(item);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

/* --------------------------- name matching ------------------------- */

const HONORIFICS = ['حاج', 'كربلايي', 'کربلایی', 'سيد', 'سید', 'آقا', 'ميرزا', 'میرزا',
  'شيخ', 'شیخ', 'استاد', 'ذاكر', 'ذاکر', 'مداح', 'حجت‌الاسلام', 'آیت‌الله'];

function normName(s) {
  return decodeEntities(String(s || ''))
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/\u064A/g, '\u06CC')
    .replace(/\u0643/g, '\u06A9')
    .replace(/\u0626/g, '\u06CC')
    .replace(/[^\u0621-\u064A\u066E-\u06D3a-z0-9]/gi, '')
    .toLowerCase();
}

function coreName(s) {
  let n = normName(s);
  let changed = true;
  while (changed) {
    changed = false;
    for (const honor of HONORIFICS) {
      const h = normName(honor);
      if (h && n.startsWith(h) && n.length > h.length + 2) {
        n = n.slice(h.length);
        changed = true;
      }
    }
  }
  return n;
}

function matchTarget(personName, target) {
  const n = coreName(personName);
  if (!n) return false;
  for (const alias of [target.name, ...(target.aliases || [])]) {
    const a = coreName(alias);
    if (!a) continue;
    if (n === a || n.endsWith(a) || n.startsWith(a)) return true;
  }
  return false;
}

function ogMeta(html, prop) {
  const re = new RegExp(
    `<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']*)["']`,
    'i',
  );
  const m = re.exec(html);
  if (m) return decodeEntities(m[1]);
  const re2 = new RegExp(
    `<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${prop}["']`,
    'i',
  );
  const m2 = re2.exec(html);
  return m2 ? decodeEntities(m2[1]) : '';
}

function pageTitle(html) {
  const m = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  return m ? stripTags(m[1]) : '';
}

function absUrl(base, maybe) {
  if (!maybe) return '';
  if (/^https?:\/\//i.test(maybe)) return maybe;
  if (maybe.startsWith('//')) return `https:${maybe}`;
  if (maybe.startsWith('/')) return `${base.replace(/\/+$/, '')}${maybe}`;
  return `${base.replace(/\/+$/, '')}/${maybe}`;
}

/* ------------------------------------------------------------------ */
/* Adapter 1/2 — jadidvand.ir & yebor.ir (same static template)         */
/* ------------------------------------------------------------------ */

async function staticListIds(listUrl, idRe, maxPages = 3) {
  const ids = [];
  for (let page = 1; page <= maxPages; page++) {
    const url = `${listUrl}${listUrl.includes('?') ? '&' : '?'}page=${page}&page_size=200`;
    let html;
    try {
      html = await fetchText(url);
    } catch {
      break;
    }
    const found = [...html.matchAll(idRe)].map((m) => m[1]);
    const fresh = found.filter((id) => !ids.includes(id));
    if (fresh.length === 0) break;
    ids.push(...fresh);
    if (found.length < 40) break; // short page ⇒ last page
  }
  return ids;
}

function pickMedia(html, kind) {
  const all = [
    ...String(html).matchAll(/https:\/\/dl\.[a-z0-9.-]+\.ir\/main\/[^"'\\\s<>)]+?\.(mp3|m4a|mp4|webm)/gi),
  ].map((m) => ({ url: m[0], ext: m[1].toLowerCase() }));
  const uniq = uniqBy(all, (x) => x.url);
  if (kind === 'audio') {
    const mp3 = uniq.find((x) => x.ext === 'mp3') || uniq.find((x) => x.ext === 'm4a');
    return mp3 ? mp3.url : '';
  }
  const videos = uniq.filter((x) => x.ext === 'mp4' || x.ext === 'webm');
  if (videos.length === 0) return '';
  for (const marker of ['1080', '720', 'hd']) {
    const hit = videos.find((v) => v.url.toLowerCase().includes(marker));
    if (hit) return hit.url;
  }
  return videos[0].url;
}

function pickImage(html) {
  const og = ogMeta(html, 'og:image');
  if (og) return og;
  const m =
    /https:\/\/dl\.[a-z0-9.-]+\.ir\/main\/[^"'\\\s<>)]+?\.(jpg|jpeg|png|webp)/i.exec(html) ||
    /(?:src|data-src)=["'](https:\/\/[^"']+?\.(?:jpg|jpeg|png|webp)(?:\?[^"']*)?)["']/i.exec(html);
  return m ? (m[1] || m[0]) : '';
}

async function scrapeStaticSite({ base, source, target, sitePerson, log }) {
  /* These two sites are single-maddah archives — skip targets they don't cover. */
  if (!matchTarget(sitePerson, target)) return [];
  const out = [];
  const kinds = [
    { list: `${base}/archive/audios/`, idRe: /\/archive\/audio\/(\d+)\//g, detail: (id) => `${base}/archive/audio/${id}/`, type: 'audio' },
    { list: `${base}/archive/videos/`, idRe: /\/archive\/video\/(\d+)\//g, detail: (id) => `${base}/archive/video/${id}/`, type: 'video' },
    { list: `${base}/archive/ceremonies/`, idRe: /\/archive\/ceremony\/(\d+)\//g, detail: (id) => `${base}/archive/ceremony/${id}/`, type: 'poster' },
  ];

  for (const kind of kinds) {
    const cap = LIMITS[kind.type];
    let ids = [];
    try {
      ids = await staticListIds(kind.list, kind.idRe);
    } catch (err) {
      log(`    ! ${source} list failed (${kind.type}): ${err.message}`);
    }
    ids = ids.slice(0, cap);
    if (ids.length === 0) continue;

    const details = await pool(ids, 6, async (id) => {
      const url = kind.detail(id);
      const html = await fetchText(url);
      const title =
        (kind.type === 'poster' ? ogMeta(html, 'og:title') : '') ||
        pageTitle(html).replace(/\s*[|\-–].*$/, '').trim() ||
        ogMeta(html, 'og:title');
      const mediaUrl = kind.type === 'poster' ? '' : pickMedia(html, kind.type);
      const image = pickImage(html);
      return { id, url, title, mediaUrl, image };
    });

    for (const d of details) {
      if (!d || d.__error) continue;
      if (kind.type === 'poster') {
        if (!d.image) continue;
        out.push({
          id: `${source}-c-${d.id}`,
          type: 'poster',
          title: d.title || 'پوستر مراسم',
          mediaUrl: d.image,
          pageUrl: d.url,
          source,
        });
      } else {
        if (!d.mediaUrl) continue;
        out.push({
          id: `${source}-${kind.type[0]}-${d.id}`,
          type: kind.type,
          title: d.title || 'بدون عنوان',
          mediaUrl: d.mediaUrl,
          poster: d.image || '',
          pageUrl: d.url,
          source,
        });
      }
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Adapter 3 — maddahionline.ir (Drupal)                                */
/* ------------------------------------------------------------------ */

async function maddahionlinePersonMap() {
  const html = await fetchText('https://maddahionline.ir/maddahan');
  const map = new Map(); // slug -> persian name
  const re = /<a[^>]+href="\/([a-z][a-z0-9-]{1,60})"[^>]*>([\s\S]{0,300}?)<\/a>/g;
  for (const m of html.matchAll(re)) {
    const slug = m[1];
    const text = stripTags(m[2]);
    if (!/[\u0600-\u06FF]/.test(text) || text.length > 60) continue;
    if (!map.has(slug)) map.set(slug, text);
  }
  return map;
}

function parseMaddahionlinePage(html, slug) {
  const items = [];
  // NOTE: the <article> tag is pretty-printed across multiple lines.
  const blockRe = /<article[^>]*class="d-track-card[\s\S]*?<\/article>/g;
  for (const m of html.matchAll(blockRe)) {
    const block = m[0];
    const openTag = block.slice(0, block.indexOf('>') + 1);
    const nid = /data-nid="(\d+)"/.exec(openTag)?.[1] || '';
    const title =
      decodeEntities(/data-player-title="([^"]*)"/.exec(openTag)?.[1] || '') ||
      decodeEntities(/title="([^"]*)"/.exec(block)?.[1] || '');
    const mediaType = /data-media-type="([^"]*)"/.exec(openTag)?.[1] || 'audio';
    const mediaUrl = absUrl(
      'https://maddahionline.ir',
      /data-(?:audio|video|media|file)-url="([^"]+)"/.exec(openTag)?.[1] || '',
    );
    const img = /<img[^>]+src="([^"]+)"/.exec(block)?.[1] || '';
    const linkPath = new RegExp(`href="/${slug}/([^"]+)"`).exec(block)?.[1] || '';
    if (!mediaUrl && !img) continue;
    items.push({
      nid,
      title,
      mediaType,
      mediaUrl,
      img: absUrl('https://maddahionline.ir', img),
      pageUrl: linkPath ? `https://maddahionline.ir/${slug}/${linkPath}` : `https://maddahionline.ir/${slug}`,
    });
  }
  return items;
}

async function scrapeMaddahionline(target, log) {
  let personMap;
  try {
    personMap = await maddahionlinePersonMap();
  } catch (err) {
    log(`    ! maddahionline person map failed: ${err.message}`);
    return [];
  }
  const matches = [...personMap.entries()].filter(([, name]) => matchTarget(name, target));
  if (matches.length === 0) return [];

  const out = [];
  for (const [slug, personName] of matches) {
    let collected = [];
    for (let page = 0; page < 5; page++) {
      const url = page === 0 ? `https://maddahionline.ir/${slug}` : `https://maddahionline.ir/${slug}?page=${page}`;
      let html;
      try {
        html = await fetchText(url);
      } catch {
        break;
      }
      const found = parseMaddahionlinePage(html, slug);
      const fresh = found.filter((f) => !collected.some((c) => c.nid && c.nid === f.nid));
      if (fresh.length === 0) break;
      collected = collected.concat(fresh);
      if (found.length < 5) break;
    }

    for (const item of collected) {
      const isVideo = item.mediaType === 'video' || /\.mp4(\?|$)/i.test(item.mediaUrl);
      if (item.mediaUrl) {
        out.push({
          id: `mio-${item.nid || slug}-${isVideo ? 'v' : 'a'}`,
          type: isVideo ? 'video' : 'audio',
          title: item.title || 'بدون عنوان',
          mediaUrl: item.mediaUrl,
          poster: item.img || '',
          pageUrl: item.pageUrl,
          source: 'maddahionline',
        });
      } else if (item.img) {
        out.push({
          id: `mio-img-${item.nid || slug}`,
          type: 'poster',
          title: item.title || personName,
          mediaUrl: item.img,
          pageUrl: item.pageUrl,
          source: 'maddahionline',
        });
      }
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Adapter 4 — kashoob.com                                              */
/* ------------------------------------------------------------------ */

async function kashoobPersons() {
  const persons = new Map(); // slug -> name
  for (let page = 1; page <= 5; page++) {
    const url = page === 1 ? 'https://kashoob.com/persons/madah' : `https://kashoob.com/persons/madah?p=${page}`;
    let html;
    try {
      html = await fetchText(url);
    } catch {
      break;
    }
    let added = 0;
    const re = /<a[^>]+href="https:\/\/kashoob\.com\/person\/([a-z0-9-]+)"[^>]*>([\s\S]{0,300}?)<\/a>/g;
    for (const m of html.matchAll(re)) {
      const name = stripTags(m[2]);
      if (!/[\u0600-\u06FF]/.test(name)) continue;
      if (!persons.has(m[1])) {
        persons.set(m[1], name);
        added++;
      }
    }
    if (added === 0) break;
  }
  return persons;
}

function parseKashoobAudioBlocks(html) {
  const items = [];
  const re = /data-url="(https:\/\/mir1\.kashoob\.com\/[^"]+)"/g;
  let m;
  while ((m = re.exec(html))) {
    const tail = html.slice(m.index, m.index + 3000);
    const href = /<a[^>]+href="(https:\/\/kashoob\.com\/(?:audio|video)\/[^"]+)"[^>]*title="([^"]*)"/.exec(tail);
    if (!href) continue;
    const img = /<img[^>]+src="(https:\/\/cdnimg\.kashoob\.com\/[^"]+)"/.exec(tail);
    items.push({
      mediaUrl: m[1],
      pageUrl: href[1],
      title: decodeEntities(href[2] || ''),
      img: img ? img[1] : '',
      isVideo: /\.(mp4|webm)(\?|$)/i.test(m[1]) || href[1].includes('/video/'),
    });
  }
  return items;
}

function parseKashoobVideoBlocks(html) {
  const items = [];
  const re = /<div class="comp-video-grid__item">([\s\S]*?)(?=<div class="comp-video-grid__item">|<\/section>|$)/g;
  for (const m of html.matchAll(re)) {
    const block = m[1];
    const href = /<a[^>]+href="(https:\/\/kashoob\.com\/video\/[^"]+)"[^>]*title="([^"]*)"/.exec(block);
    if (!href) continue;
    const img = /<img[^>]+src="(https:\/\/cdnimg\.kashoob\.com\/[^"]+)"/.exec(block);
    items.push({
      mediaUrl: '',
      pageUrl: href[1],
      title: decodeEntities(href[2] || ''),
      img: img ? img[1] : '',
      isVideo: true,
    });
  }
  return items;
}

async function kashoobVideoMedia(pageUrl) {
  try {
    const html = await fetchText(pageUrl);
    const inVideo = /<video[^>]+src="([^"]+)"/.exec(html)?.[1];
    if (inVideo) return decodeEntities(inVideo);
    const mp4 = /https:\/\/mir1\.kashoob\.com\/[^"'\\\s<>]+?\.mp4[^"'\\\s<>]*/i.exec(html)?.[0];
    return mp4 ? decodeEntities(mp4) : '';
  } catch {
    return '';
  }
}

async function scrapeKashoob(target, log) {
  let persons;
  try {
    persons = await kashoobPersons();
  } catch (err) {
    log(`    ! kashoob person list failed: ${err.message}`);
    return [];
  }
  const matches = [...persons.entries()].filter(([, name]) => matchTarget(name, target));
  if (matches.length === 0) return [];

  const out = [];
  for (const [slug] of matches) {
    /* --- audio: person page + audios listing (data-url is inline) --- */
    const audioPages = [
      `https://kashoob.com/person/${slug}`,
      `https://kashoob.com/audios/person/${slug}/`,
      `https://kashoob.com/audios/person/${slug}/?page=2`,
    ];
    let audios = [];
    for (const url of audioPages) {
      try {
        const html = await fetchText(url);
        audios = audios.concat(parseKashoobAudioBlocks(html));
      } catch {
        /* page may not exist — ignore */
      }
    }
    audios = uniqBy(audios, (a) => a.mediaUrl || a.pageUrl);

    for (const a of audios.slice(0, LIMITS.audio)) {
      if (!a.mediaUrl) continue;
      out.push({
        id: `ksh-a-${hashString(a.mediaUrl)}`,
        type: a.isVideo ? 'video' : 'audio',
        title: a.title || 'بدون عنوان',
        mediaUrl: a.mediaUrl,
        poster: a.img || '',
        pageUrl: a.pageUrl,
        source: 'kashoob',
      });
    }

    /* --- video: listing pages, then a detail fetch for the direct file --- */
    const videoPages = [
      `https://kashoob.com/videos/person/${slug}/`,
      `https://kashoob.com/videos/person/${slug}/?page=2`,
      `https://kashoob.com/person/${slug}`,
    ];
    let videos = [];
    for (const url of videoPages) {
      try {
        const html = await fetchText(url);
        videos = videos.concat(parseKashoobVideoBlocks(html));
      } catch {
        /* ignore */
      }
    }
    videos = uniqBy(videos, (v) => v.pageUrl).slice(0, LIMITS.videoDetailFetches);

    const resolved = await pool(videos, 4, async (v) => ({
      ...v,
      mediaUrl: v.mediaUrl || (await kashoobVideoMedia(v.pageUrl)),
    }));

    for (const v of resolved) {
      if (!v || v.__error || !v.mediaUrl) continue;
      out.push({
        id: `ksh-v-${hashString(v.mediaUrl)}`,
        type: 'video',
        title: v.title || 'بدون عنوان',
        mediaUrl: v.mediaUrl,
        poster: v.img || '',
        pageUrl: v.pageUrl,
        source: 'kashoob',
      });
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Adapter 5 — navaapp.com (Nuxt + rows API)                            */
/* ------------------------------------------------------------------ */

function navaappSlugVariants(name) {
  const variants = new Set();
  const trimmed = name.trim();
  const add = (s) => {
    const clean = s.replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    if (clean) variants.add(clean);
  };
  add(trimmed);
  add(trimmed.replace(/(محمد|محمدرضا|سید|امیر|حاج)\s+/g, '$1')); // "محمد رضا" → "محمدرضا"
  add(trimmed.replace(/^(حاج|سید|آقا)\s+/, ''));
  add(trimmed.replace(/^(حاج|سید|آقا)\s+/, '').replace(/(محمد|محمدرضا)\s+/g, '$1'));
  add(trimmed.replace(/\s+/g, '')); // no separators at all
  return [...variants];
}

async function navaappFindPerson(target) {
  const variants = navaappSlugVariants(target.name);
  for (const alias of target.aliases || []) variants.push(...navaappSlugVariants(alias));

  for (const slug of variants) {
    const url = `https://navaapp.com/person/${encodeURIComponent(slug)}`;
    let html;
    try {
      html = await fetchText(url, { retries: 1 });
    } catch {
      continue;
    }
    const title = pageTitle(html);
    if (!title || title.includes('پیدا نشد')) continue;
    if (!matchTarget(title.replace(/^دانلود مداحی های\s*/, ''), target)) continue;
    return { slug, title };
  }
  return null;
}

async function scrapeNavaapp(target) {
  const person = await navaappFindPerson(target);
  if (!person) return [];

  const out = [];
  for (let page = 1; page <= 4; page++) {
    const url = `https://navaapp.com/api/user/v1/person/${encodeURIComponent(person.slug)}/rows?page=${page}&per_page=100`;
    let data;
    try {
      data = await fetchJSON(url);
    } catch {
      break;
    }
    const rows = data?.rows?.data || [];
    if (rows.length === 0) break;

    for (const row of rows) {
      const items = Array.isArray(row.items) ? row.items : [];
      for (const item of items) {
        const address = item?.sound?.address || '';
        if (!address) continue;
        const mediaUrl = `https://dl1.navaapp.com/voices/${address}`;
        const imageId = item.image || item.cover || item?.sound?.image || '';
        const poster = imageId ? `https://dl1.navaapp.com/images/${imageId}_600.webp` : '';
        const isVideo = item.type === 'video' || /\.(mp4|webm)(\?|$)/i.test(address);
        out.push({
          id: `nva-${item._id || hashString(mediaUrl)}`,
          type: isVideo ? 'video' : 'audio',
          title: item.name || 'بدون عنوان',
          mediaUrl,
          poster,
          pageUrl: item.slug ? `https://navaapp.com/nava/${encodeURIComponent(item.slug)}` : '',
          source: 'navaapp',
        });
      }
    }
    if (rows.length < 10) break;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Adapter 6 — radio.neynavaplus.com (JSON API)                         */
/* ------------------------------------------------------------------ */

function hashString(s) {
  let h = 5381;
  const str = String(s);
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

const NEY_BASE = 'https://radio.neynavaplus.com';
const VOD_BASE = 'https://vod.neynavaplus.com';

async function neynavaMaddahs() {
  const list = await fetchJSON(`${NEY_BASE}/api/maddahs?status=ACTIVE`);
  return Array.isArray(list) ? list : list?.data || [];
}

async function scrapeNeynava(target, personsCache, log) {
  if (!personsCache.value) {
    try {
      personsCache.value = await neynavaMaddahs();
    } catch (err) {
      log(`    ! neynava maddah list failed: ${err.message}`);
      personsCache.value = [];
    }
  }
  const matches = personsCache.value.filter((p) => matchTarget(p.name, target));
  if (matches.length === 0) return [];

  const out = [];
  for (const person of matches) {
    for (const type of ['AUDIO', 'VIDEO']) {
      let data;
      try {
        data = await fetchJSON(
          `${NEY_BASE}/api/media?type=${type}&maddahId=${person.id}&limit=100&sortBy=displayId&sortOrder=desc`,
        );
      } catch {
        continue;
      }
      const rows = Array.isArray(data) ? data : data?.data || [];
      for (const row of rows) {
        if (!row.filePath) continue;
        const mediaUrl = `${VOD_BASE}${row.filePath}`;
        const poster = row.thumbnail ? `${VOD_BASE}${row.thumbnail}` : '';
        const isVideo = type === 'VIDEO' || /\.(mp4|webm|m3u8)(\?|$)/i.test(row.filePath);
        const kind = isVideo ? 'video' : 'audio';
        out.push({
          id: `ney-${kind[0]}-${row.displayId || hashString(mediaUrl)}`,
          type: kind,
          title: row.title || 'بدون عنوان',
          mediaUrl,
          poster,
          pageUrl: `${NEY_BASE}/${isVideo ? 'video' : 'audio'}/${row.displayId || ''}`.replace(/\/$/, ''),
          source: 'neynava',
        });
        if (poster) {
          out.push({
            id: `ney-p-${row.displayId || hashString(poster)}`,
            type: 'poster',
            title: row.title || 'پوستر',
            mediaUrl: poster,
            pageUrl: `${NEY_BASE}/${isVideo ? 'video' : 'audio'}/${row.displayId || ''}`.replace(/\/$/, ''),
            source: 'neynava',
          });
        }
      }
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Main                                                                 */
/* ------------------------------------------------------------------ */

function log(msg) {
  process.stdout.write(`${msg}\n`);
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });

  const started = Date.now();
  const neynavaCache = { value: null };

  const index = {
    generatedAt: new Date().toISOString(),
    maddahs: [],
  };

  for (const target of TARGETS) {
    log(`\n== ${target.name} (${target.slug})`);
    const collected = [];

    const run = async (source, fn) => {
      if (!SOURCES.includes(source)) return;
      try {
        const items = await fn();
        collected.push(...items);
        log(`    ${source}: ${items.length} items`);
      } catch (err) {
        log(`    ! ${source} failed: ${err.message}`);
      }
    };

    await run('jadidvand', () =>
      scrapeStaticSite({
        base: 'https://jadidvand.ir',
        source: 'jadidvand',
        target,
        sitePerson: 'محمدرضا جدیدوند',
        log,
      }),
    );
    await run('yebor', () =>
      scrapeStaticSite({
        base: 'https://yebor.ir',
        source: 'yebor',
        target,
        sitePerson: 'مرتضی یبرنژاد',
        log,
      }),
    );
    await run('maddahionline', () => scrapeMaddahionline(target, log));
    await run('kashoob', () => scrapeKashoob(target, log));
    await run('navaapp', () => scrapeNavaapp(target));
    await run('neynava', () => scrapeNeynava(target, neynavaCache, log));

    const deduped = uniqBy(collected, (i) => `${i.type}|${i.mediaUrl}`);
    const perSource = new Map();
    const items = [];
    for (const item of deduped) {
      const key = `${item.source}|${item.type}`;
      const seen = perSource.get(key) || 0;
      const cap = LIMITS[item.type] || 40;
      if (seen >= cap) continue;
      perSource.set(key, seen + 1);
      items.push(item);
    }
    const counts = { audio: 0, video: 0, poster: 0 };
    const sources = new Set();
    for (const item of items) {
      counts[item.type] = (counts[item.type] || 0) + 1;
      sources.add(item.source);
    }

    index.maddahs.push({
      slug: target.slug,
      name: target.name,
      counts,
      sources: [...sources],
      total: items.length,
    });

    await writeFile(
      path.join(OUT_DIR, `${target.slug}.json`),
      JSON.stringify(
        { slug: target.slug, name: target.name, generatedAt: index.generatedAt, items },
        null,
        1,
      ),
      'utf8',
    );
    log(`    => total ${items.length} (صوت ${counts.audio} · ویدیو ${counts.video} · پوستر ${counts.poster})`);
  }

  await writeFile(path.join(OUT_DIR, 'index.json'), JSON.stringify(index, null, 1), 'utf8');

  const secs = Math.round((Date.now() - started) / 1000);
  const withContent = index.maddahs.filter((m) => m.total > 0).length;
  log(`\nDone in ${secs}s — ${withContent}/${TARGETS.length} maddahs with content.`);
  log(`Output: ${OUT_DIR}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

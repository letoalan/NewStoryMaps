/**
 * StoryMap — Optimisation binaire d'images & détection de textes modèles (inspiré du dépôt AFE)
 */

import type { StoryMap } from '../types/story';
import type { Block } from '../types/project';

/** Empreinte FNV-1a synchrone 64 bits pour dédupliquer rapidement images et DataURLs (AFE image-utils) */
export function hashDataString(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch & 0xff;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= (ch ^ (i & 0xff)) & 0xff;
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return `${input.length}-${h1.toString(16)}-${h2.toString(16)}`;
}

/** Décode une DataURL en octets bruts, mime et extension fichier */
export function dataUrlToBytes(dataUrl: string): { bytes: Uint8Array; mime: string; ext: string } | null {
  if (!dataUrl || !dataUrl.startsWith('data:')) return null;
  const comma = dataUrl.indexOf(',');
  if (comma === -1) return null;
  const meta = dataUrl.slice(0, comma);
  const body = dataUrl.slice(comma + 1);
  const mimeMatch = meta.match(/data:([^;]+)/i);
  const mime = mimeMatch ? mimeMatch[1].toLowerCase() : 'image/jpeg';
  const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : mime.includes('svg') ? 'svg' : mime.includes('gif') ? 'gif' : 'jpg';

  try {
    if (/;base64/i.test(meta)) {
      const nodeBuf = (globalThis as unknown as { Buffer?: { from: (s: string, enc: string) => { toString: (e: string) => string } } }).Buffer;
      const bin = typeof atob === 'function' ? atob(body) : (nodeBuf ? nodeBuf.from(body, 'base64').toString('binary') : '');
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return { bytes, mime, ext };
    }
    const bytes = new TextEncoder().encode(decodeURIComponent(body));
    return { bytes, mime, ext };
  } catch {
    return null;
  }
}

/** Redimensionne et compresse une image DataURL dans le navigateur via canvas (repli sûr en Node) */
export async function optimizeImageDataUrl(dataUrl: string, maxDim = 1600, quality = 0.84): Promise<string> {
  if (!dataUrl.startsWith('data:image/') || dataUrl.startsWith('data:image/svg+xml')) return dataUrl;
  if (typeof document === 'undefined' || typeof createImageBitmap === 'undefined') return dataUrl;
  const decoded = dataUrlToBytes(dataUrl);
  if (!decoded || decoded.bytes.length < 40_000) return dataUrl;

  try {
    const blob = new Blob([decoded.bytes.buffer as ArrayBuffer], { type: decoded.mime });
    const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) { bitmap.close?.(); return dataUrl; }
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close?.();
    const targetMime = decoded.mime === 'image/png' ? 'image/png' : 'image/jpeg';
    const out = canvas.toDataURL(targetMime, quality);
    return out && out.length < dataUrl.length ? out : dataUrl;
  } catch {
    return dataUrl;
  }
}

async function optimizeBlockImages(
  b: Block,
  cache: Map<string, string>,
  maxDim: number,
  quality: number,
  stats: { count: number; saved: number }
): Promise<Block> {
  const opt = async (u: unknown): Promise<string> => {
    if (typeof u !== 'string' || !u.startsWith('data:image/')) return String(u || '');
    if (cache.has(u)) return cache.get(u)!;
    const res = await optimizeImageDataUrl(u, maxDim, quality);
    cache.set(u, res);
    if (res.length < u.length) { stats.count++; stats.saved += u.length - res.length; }
    return res;
  };
  const d = { ...b.data };
  if (typeof d.url === 'string' && d.url.startsWith('data:image/')) d.url = await opt(d.url);
  if (typeof d.src === 'string' && d.src.startsWith('data:image/')) d.src = await opt(d.src);
  if (Array.isArray(d.images)) d.images = await Promise.all((d.images as string[]).map((u) => opt(u)));
  if (Array.isArray(d.items)) d.items = await Promise.all((d.items as Array<{ url: string; caption?: string }>).map(async (it) => ({ ...it, url: await opt(it.url) })));
  if (Array.isArray(d.contactSheetItems)) d.contactSheetItems = await Promise.all((d.contactSheetItems as Array<{ url: string; caption?: string }>).map(async (it) => ({ ...it, url: await opt(it.url) })));
  return { ...b, data: d };
}

/** Compresse toutes les images DataURL d'un StoryMap avec cache par URL identique */
export async function optimizeStoryImages(
  story: StoryMap,
  options?: { maxDim?: number; quality?: number }
): Promise<{ story: StoryMap; compressedCount: number; savedBytes: number }> {
  const maxDim = options?.maxDim ?? 1600;
  const quality = options?.quality ?? 0.84;
  const cache = new Map<string, string>();
  const stats = { count: 0, saved: 0 };

  const optStr = async (s?: string) => {
    if (!s || !s.startsWith('data:image/')) return s;
    if (cache.has(s)) return cache.get(s)!;
    const res = await optimizeImageDataUrl(s, maxDim, quality);
    cache.set(s, res);
    if (res.length < s.length) { stats.count++; stats.saved += s.length - res.length; }
    return res;
  };

  const next: StoryMap = { ...story };
  if (next.brand?.logo) next.brand = { ...next.brand, logo: await optStr(next.brand.logo) };
  if (next.hero) next.hero = { ...next.hero, mediaUrl: await optStr(next.hero.mediaUrl), posterUrl: await optStr(next.hero.posterUrl), logoUrl: await optStr(next.hero.logoUrl) };
  if (Array.isArray(next.steps)) {
    next.steps = await Promise.all(next.steps.map(async (s) => ({
      ...s,
      media: s.media ? { ...s.media, url: (await optStr(s.media.url)) || s.media.url } : undefined,
      blocks: Array.isArray(s.blocks) ? await Promise.all(s.blocks.map((b) => optimizeBlockImages(b, cache, maxDim, quality, stats))) : undefined,
    })));
  }
  if (Array.isArray(next.pages)) {
    next.pages = await Promise.all(next.pages.map(async (p) => ({
      ...p,
      hero: p.hero ? { ...p.hero, mediaUrl: await optStr(p.hero.mediaUrl), posterUrl: await optStr(p.hero.posterUrl) } : undefined,
      blocks: await Promise.all((p.blocks || []).map((b) => optimizeBlockImages(b, cache, maxDim, quality, stats))),
    })));
  }
  return { story: next, compressedCount: stats.count, savedBytes: stats.saved };
}

/** Ensemble de textes modèles génériques à filtrer lors du nettoyage AFE */
export function buildBoilerplateSet(story: StoryMap): Set<string> {
  const candidates = [
    'description de l’étape...',
    "description de l'étape...",
    'décrivez cette étape de votre récit ici.',
    'rédigez votre paragraphe de récit…',
    'texte de l’encadré mis en avant…',
    story.graphicCharter?.example?.title,
    story.graphicCharter?.example?.description,
    story.graphicCharter?.imagery?.guidelines,
  ];
  const set = new Set<string>();
  for (const c of candidates) if (c && typeof c === 'string') set.add(c.replace(/\s+/g, ' ').trim().toLowerCase());
  return set;
}

export function isLikelyBoilerplate(rawHtml: string, boilerSet: Set<string>): boolean {
  const plain = String(rawHtml || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  if (!plain) return true;
  if (boilerSet.has(plain)) return true;
  for (const b of boilerSet) {
    if (b && plain.length < 160 && plain === b) return true;
  }
  return false;
}

/**
 * StoryMap — Optimiseur de sortie HTML autonome & Diagnostic pré-export (inspiré du dépôt AFE)
 */

import type { StoryMap } from '../types/story';
import type { Block } from '../types/project';
import { hashDataString, buildBoilerplateSet, isLikelyBoilerplate } from './imageOptimizer';

export interface OptimizationDiagnostics {
  totalImages: number;
  dataUrlImages: number;
  duplicateImages: number;
  heavyImages: number;
  missingAltCount: number;
  emptyOrBoilerplateBlocks: number;
  suspectUrls: string[];
  rawEstimatedBytes: number;
  optimizedEstimatedBytes: number;
  afeZipEstimatedHtmlBytes: number;
}

export interface HtmlOptimizeOptions {
  deduplicateMedia?: boolean;
  cleanWhitespace?: boolean;
  enforceAccessibility?: boolean;
  stripDuplicateStoryDataTag?: boolean;
}

export interface OptimizationReport {
  rawBytes: number;
  optimizedBytes: number;
  savedBytes: number;
  savedPercent: number;
  dedupedAssets: number;
  accessibilityFixes: number;
}

function collectMediaRefs(
  story: StoryMap,
  onUrl: (url: string, alt?: string) => void
): void {
  if (story.brand?.logo) onUrl(story.brand.logo, 'Logo');
  if (story.hero?.mediaUrl) onUrl(story.hero.mediaUrl, story.hero.title);
  if (story.hero?.posterUrl) onUrl(story.hero.posterUrl, story.hero.title);
  (story.steps || []).forEach((s) => {
    if (s.media?.url) onUrl(s.media.url, s.media.alt || s.media.caption);
    (s.blocks || []).forEach((b) => visitBlockMedia(b, onUrl));
  });
  (story.pages || []).forEach((p) => {
    if (p.hero?.mediaUrl) onUrl(p.hero.mediaUrl, p.hero.title);
    (p.blocks || []).forEach((b) => visitBlockMedia(b, onUrl));
  });
}

function visitBlockMedia(b: Block, onUrl: (url: string, alt?: string) => void): void {
  const d = b.data || {};
  if (typeof d.url === 'string' && d.url) onUrl(d.url, String(d.alt || d.caption || ''));
  if (Array.isArray(d.images)) (d.images as string[]).forEach((u) => u && onUrl(u, String(d.caption || '')));
  if (Array.isArray(d.items)) (d.items as Array<{ url: string; caption?: string }>).forEach((it) => it?.url && onUrl(it.url, it.caption));
}

/** Diagnostic pré-export complet (poids, doublons base64, images lourdes, accessibilité, textes modèles) */
export function analyzeStoryForOptimization(story: StoryMap): OptimizationDiagnostics {
  const seen = new Map<string, number>();
  let totalImages = 0, dataUrlImages = 0, duplicateImages = 0, heavyImages = 0, missingAltCount = 0, mediaBytes = 0;
  const suspectUrls: string[] = [];

  collectMediaRefs(story, (url, alt) => {
    totalImages++;
    if (!alt || !alt.replace(/<[^>]+>/g, '').trim()) missingAltCount++;
    if (url.startsWith('data:')) {
      dataUrlImages++;
      mediaBytes += url.length;
      if (url.length > 450_000) heavyImages++;
      const h = hashDataString(url);
      if (seen.has(h)) duplicateImages++;
      seen.set(h, (seen.get(h) || 0) + 1);
    } else if (!/^(https?:\/\/|\/|assets\/|images\/)/i.test(url)) {
      suspectUrls.push(url.slice(0, 80));
    }
  });

  const boiler = buildBoilerplateSet(story);
  let emptyOrBoilerplateBlocks = 0;
  const checkBlocks = (blocks?: Block[]) => {
    (blocks || []).forEach((b) => {
      if (['text', 'callout', 'legend', 'source'].includes(b.type) && isLikelyBoilerplate(String(b.data?.text || ''), boiler)) {
        emptyOrBoilerplateBlocks++;
      }
    });
  };
  (story.steps || []).forEach((s) => checkBlocks(s.blocks));
  (story.pages || []).forEach((p) => checkBlocks(p.blocks));

  const jsonBytes = JSON.stringify(story).length;
  const isMode1 = story.mode !== 'rich-document' && story.mode !== 'brochure';
  const rawEstimatedBytes = (isMode1 ? jsonBytes * 2 : jsonBytes) + mediaBytes + 18_000;
  const uniqueMediaBytes = Array.from(seen.keys()).reduce((s, h) => s + (parseInt(h.split('-')[0], 10) || 0), 0);
  const optimizedEstimatedBytes = Math.max(12_000, jsonBytes - Math.max(0, mediaBytes - uniqueMediaBytes) + 16_000);
  return {
    totalImages, dataUrlImages, duplicateImages, heavyImages, missingAltCount,
    emptyOrBoilerplateBlocks, suspectUrls, rawEstimatedBytes, optimizedEstimatedBytes,
    afeZipEstimatedHtmlBytes: 8_500,
  };
}

/** Nettoie les blocs vides / textes modèles d'un projet avant export si souhaité */
export function cleanStoryBoilerplate(story: StoryMap): { story: StoryMap; removedCount: number } {
  const boiler = buildBoilerplateSet(story);
  let removedCount = 0;
  const filterBlocks = (blocks: Block[]) => blocks.filter((b) => {
    if (['text', 'callout'].includes(b.type) && isLikelyBoilerplate(String(b.data?.text || ''), boiler)) {
      removedCount++;
      return false;
    }
    return true;
  });
  return {
    story: {
      ...story,
      steps: (story.steps || []).map((s) => ({ ...s, blocks: Array.isArray(s.blocks) ? filterBlocks(s.blocks) : undefined })),
      pages: (story.pages || []).map((p) => ({ ...p, blocks: filterBlocks(p.blocks || []) })),
    },
    removedCount,
  };
}

/** Optimise un document HTML autonome généré : déduplication DataURLs, ARIA, nettoyage DOM/JSON redondant */
export function optimizeStandaloneHTML(
  rawHtml: string,
  options: HtmlOptimizeOptions = {}
): { html: string; report: OptimizationReport } {
  const rawBytes = rawHtml.length;
  let html = rawHtml;
  let dedupedAssets = 0;
  let accessibilityFixes = 0;

  if (options.stripDuplicateStoryDataTag !== false) {
    html = html.replace(/<script id="story-data" type="application\/json">[\s\S]*?<\/script>/i, '');
  }

  if (options.enforceAccessibility !== false) {
    html = html.replace(/<img\b([^>]*)>/gi, (_full, attrs: string) => {
      let nextAttrs = attrs;
      if (!/\balt\s*=/i.test(nextAttrs)) { nextAttrs += ' alt=""'; accessibilityFixes++; }
      if (!/\bdecoding\s*=/i.test(nextAttrs)) nextAttrs += ' decoding="async"';
      if (!/\bloading\s*=/i.test(nextAttrs) && !/hero-photo/i.test(nextAttrs)) nextAttrs += ' loading="lazy"';
      return `<img${nextAttrs}>`;
    });
  }

  if (options.deduplicateMedia !== false) {
    const counts = new Map<string, number>();
    const dataRe = /(["'])(data:image\/[^"']{256,})\1/g;
    let m: RegExpExecArray | null;
    while ((m = dataRe.exec(html)) !== null) {
      counts.set(m[2], (counts.get(m[2]) || 0) + 1);
    }
    const assets: Record<string, string> = {};
    const urlToId = new Map<string, string>();
    let idx = 1;
    counts.forEach((cnt, url) => {
      if (cnt >= 2) {
        const id = `afe-a${idx++}`;
        assets[id] = url;
        urlToId.set(url, id);
      }
    });
    if (idx > 1) {
      dedupedAssets = idx - 1;
      html = html.replace(/src=(["'])(data:image\/[^"']{256,})\1/gi, (full, _q, url) => {
        const id = urlToId.get(url);
        return id ? `src="" data-afe-asset="${id}"` : full;
      });
      const manifestTag = `<script id="afe-assets-manifest" type="application/json">${JSON.stringify(assets).replace(/</g, '\\u003c')}</script>`;
      const hydrateJs = `<script>(function(){try{var m=JSON.parse(document.getElementById('afe-assets-manifest').textContent||'{}');document.querySelectorAll('[data-afe-asset]').forEach(function(el){var id=el.getAttribute('data-afe-asset');if(m[id])el.setAttribute('src',m[id]);});}catch(_){}})();</script>`;
      html = html.replace(/<script id="storymap-data"/i, `${manifestTag}\n${hydrateJs}\n<script id="storymap-data"`);
    }
  }

  if (options.cleanWhitespace !== false) {
    html = html.replace(/>\s{4,}</g, '>\n<');
  }

  const optimizedBytes = html.length;
  const savedBytes = Math.max(0, rawBytes - optimizedBytes);
  const savedPercent = rawBytes > 0 ? Math.round((savedBytes / rawBytes) * 100) : 0;
  return { html, report: { rawBytes, optimizedBytes, savedBytes, savedPercent, dedupedAssets, accessibilityFixes } };
}

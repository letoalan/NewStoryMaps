/**
 * StoryMap — Générateur de site statique modulaire ZIP inspiré du dépôt AFE (<= maxLines/fichier + assets + wiki)
 */

import type { StoryMap } from '../types/story';
import type { Block } from '../types/project';
import type { ZipEntry } from './zip';
import { sanitizeHTML } from './sanitize';
import { hashDataString, dataUrlToBytes, optimizeStoryImages } from './imageOptimizer';
import { cleanStoryBoilerplate, analyzeStoryForOptimization, type OptimizationDiagnostics } from './htmlOptimizer';
import { resolveStepBlocks } from './stepBlocks';
import {
  buildAfeTokensCss, buildAfeLayoutCss, buildAfeComponentsCss,
  buildAfeIndexHtml, buildAfeRenderJs, buildAfeAppJs,
} from './afeTemplates';
import { buildAfeWikiEntries } from './afeWiki';

export interface AfeBundleOptions {
  maxLinesPerFile?: number;
  compressImages?: boolean;
  cleanBoilerplate?: boolean;
  imageMaxDim?: number;
}

export interface AfeBundleResult {
  entries: ZipEntry[];
  diagnostics: OptimizationDiagnostics;
  fileCount: number;
  chunkCount: number;
  assetCount: number;
}

function slugify(str: string): string {
  return String(str || 'item').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'item';
}

export function packDataChunks(statements: string[], maxLines = 195): Array<{ name: string; data: string }> {
  const limit = Math.max(40, Math.min(200, maxLines));
  const header = [
    `/* Segment de données AFE généré (<= ${limit} lignes) */`,
    'window.SITE_ARTICLES=window.SITE_ARTICLES||[];',
    'window.SITE_PHOTO_MAP=window.SITE_PHOTO_MAP||{};',
    'window.SITE_GALLERY=window.SITE_GALLERY||[];',
    'window.SITE_MAP_POINTS=window.SITE_MAP_POINTS||[];',
  ];
  const files: Array<{ name: string; data: string }> = [];
  let cur = [...header];
  for (const stmt of statements) {
    const stmtLines = stmt.split('\n');
    if (cur.length + stmtLines.length > limit && cur.length > header.length) {
      files.push({ name: `js/data-chunk-${files.length + 1}.js`, data: cur.join('\n') });
      cur = [...header];
    }
    cur.push(...stmtLines);
  }
  if (cur.length > header.length || files.length === 0) {
    files.push({ name: `js/data-chunk-${files.length + 1}.js`, data: cur.join('\n') });
  }
  return files;
}

export async function buildAfeStaticSiteBundle(story: StoryMap, options: AfeBundleOptions = {}): Promise<AfeBundleResult> {
  const maxLines = Math.max(60, Math.min(200, options.maxLinesPerFile ?? 195));
  let working = story;
  if (options.compressImages !== false) {
    working = (await optimizeStoryImages(working, { maxDim: options.imageMaxDim ?? 1600 })).story;
  }
  if (options.cleanBoilerplate !== false) {
    working = cleanStoryBoilerplate(working).story;
  }
  const diagnostics = analyzeStoryForOptimization(working);

  const assetEntries: ZipEntry[] = [];
  const photos: Array<{ id: string; src: string; name: string; caption: string }> = [];
  const idByHash = new Map<string, string>();
  const pathById = new Map<string, string>();

  const registerMedia = (url?: string, hint = 'photo', caption = '', isLogo = false): string | null => {
    if (!url || typeof url !== 'string') return null;
    if (url.startsWith('data:')) {
      const h = hashDataString(url);
      if (idByHash.has(h)) return idByHash.get(h)!;
      const dec = dataUrlToBytes(url);
      if (!dec) return null;
      const id = `ph-${photos.length + 1}`;
      const zipPath = isLogo
        ? `assets/logos/${slugify(hint)}.${dec.ext}`
        : `assets/photos/${String(photos.length + 1).padStart(2, '0')}-${slugify(hint)}.${dec.ext}`;
      idByHash.set(h, id);
      pathById.set(id, zipPath);
      assetEntries.push({ name: zipPath, data: dec.bytes });
      if (!isLogo) photos.push({ id, src: zipPath, name: hint, caption });
      return id;
    }
    const id = `ext-${photos.length + 1}`;
    pathById.set(id, url);
    if (!isLogo) photos.push({ id, src: url, name: hint, caption });
    return id;
  };

  const logoId = registerMedia(working.brand?.logo || working.hero?.logoUrl, 'logo-primary', '', true);
  const heroId = registerMedia(working.hero?.mediaUrl || working.hero?.posterUrl, 'hero-cover', '', true);
  const logoPath = logoId ? pathById.get(logoId) : undefined;
  const heroPath = heroId ? pathById.get(heroId) : undefined;

  const mapPoints: Array<{ title: string; coords: [number, number]; zoom: number }> = [];
  const articles: Array<{ id: string; title: string; blocks: unknown[] }> = [];

  const convertBlocks = (blocks: Block[], prefix: string): Array<Record<string, unknown>> =>
    blocks.flatMap((b): Array<Record<string, unknown>> => {
      const d = b.data || {};
      if (b.type === 'title') return [{ kind: 'heading', html: sanitizeHTML(String(d.text || '')) }];
      if (b.type === 'callout') return [{ kind: 'callout', html: sanitizeHTML(String(d.text || '')) }];
      if (b.type === 'table') return [{ kind: 'table', headers: Array.isArray(d.headers) ? d.headers : [], rows: Array.isArray(d.rows) ? d.rows : [] }];
      if (b.type === 'image' || b.type === 'gallery') {
        const urls = [typeof d.url === 'string' ? d.url : '', ...(Array.isArray(d.images) ? d.images.map(String) : [])].filter(Boolean);
        return urls.map((u, idx): Record<string, unknown> | null => {
          const pid = registerMedia(u, `${prefix}-${idx + 1}`, String(d.caption || ''));
          return pid ? { kind: 'image', photoId: pid, caption: sanitizeHTML(String(d.caption || '')), alt: String(d.alt || '') } : null;
        }).filter((x): x is Record<string, unknown> => x !== null);
      }
      if (b.type === 'button' || b.type === 'hero-nav' || b.type === 'form') return [];
      const html = sanitizeHTML(String(d.text || ''));
      return html ? [{ kind: 'paragraph', html }] : [];
    });

  if (working.mode === 'rich-document' || working.mode === 'brochure') {
    (working.pages || []).forEach((p, idx) => {
      articles.push({ id: `sec-${idx + 1}`, title: p.title || `Page ${idx + 1}`, blocks: convertBlocks(p.blocks || [], `page-${idx + 1}`) });
    });
    (working.maps || []).forEach((m) => {
      if (m.view?.center) mapPoints.push({ title: m.name || 'Carte', coords: m.view.center, zoom: m.view.zoom || 11 });
    });
  } else {
    (working.steps || []).forEach((s, idx) => {
      const blks = resolveStepBlocks(s);
      articles.push({ id: `step-${idx + 1}`, title: s.title || `Étape ${idx + 1}`, blocks: convertBlocks(blks, s.title || `etape-${idx + 1}`) });
      if (s.camera?.center) mapPoints.push({ title: s.title, coords: s.camera.center, zoom: s.camera.zoom || 11 });
    });
  }

  const stmts: string[] = [];
  photos.forEach((p) => {
    stmts.push(`window.SITE_PHOTO_MAP[${JSON.stringify(p.id)}]=${JSON.stringify(p)};`);
    stmts.push(`window.SITE_GALLERY.push(${JSON.stringify(p)});`);
  });
  articles.forEach((a) => {
    stmts.push(`window.SITE_ARTICLES.push({id:${JSON.stringify(a.id)},title:${JSON.stringify(a.title)},blocks:[]});`);
    a.blocks.forEach((b) => stmts.push(`window.SITE_ARTICLES[window.SITE_ARTICLES.length-1].blocks.push(${JSON.stringify(b)});`));
  });
  mapPoints.forEach((pt) => stmts.push(`window.SITE_MAP_POINTS.push(${JSON.stringify(pt)});`));

  const dataChunks = packDataChunks(stmts, maxLines);
  const accent = working.appearance?.accentColor || '#0b7fb0';
  const indexHtml = buildAfeIndexHtml({
    title: working.title || 'StoryMap AFE', subtitle: working.subtitle || '', author: working.author || '',
    sections: articles.map((a) => ({ id: a.id, title: a.title })),
    dataFiles: dataChunks.map((c) => c.name),
    hasMap: mapPoints.length > 0, hasGallery: photos.length > 0, heroPath, logoPath,
  });
  const wikiEntries = buildAfeWikiEntries({
    title: working.title || 'StoryMap AFE', sectionCount: articles.length,
    photoCount: photos.length, chunkCount: dataChunks.length, mapPointCount: mapPoints.length, maxLines,
  });

  const entries: ZipEntry[] = [
    { name: 'index.html', data: indexHtml },
    { name: 'css/tokens.css', data: buildAfeTokensCss(working) },
    { name: 'css/layout.css', data: buildAfeLayoutCss() },
    { name: 'css/components.css', data: buildAfeComponentsCss() },
    ...dataChunks,
    { name: 'js/render.js', data: buildAfeRenderJs() },
    { name: 'js/app.js', data: buildAfeAppJs(accent) },
    ...assetEntries,
    ...wikiEntries,
    { name: 'storymap.json', data: JSON.stringify(working, null, 2) },
    { name: 'optimization-report.json', data: JSON.stringify(diagnostics, null, 2) },
  ];

  return { entries, diagnostics, fileCount: entries.length, chunkCount: dataChunks.length, assetCount: assetEntries.length };
}

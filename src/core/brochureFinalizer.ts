/**
 * StoryMap — Module d'audit, d'amélioration et de finalisation Brochure PDF (Mode Brochure)
 */

import type { StoryMap } from '../types/story';
import type { Block } from '../types/project';
import { runBrochurePreflight, type BrochurePreflightReport } from './brochurePreflight';
import { runEditorialPreflight } from './editorialPreflight';
import { extractProjectThemeTokens, measureColorContrast, DEFAULT_THEME_TOKENS } from './themeResolver';
import { cleanStoryBoilerplate } from './htmlOptimizer';
import { optimizeStoryImages } from './imageOptimizer';
import { DEFAULT_HERO_PHOTO } from './heroRenderer';
import { resolveBrochureDimensions } from './pdfPageFormats';

export interface BrochurePdfFinding {
  category: 'dpi' | 'layout' | 'print' | 'credits';
  severity: 'error' | 'warning' | 'info';
  message: string;
  autoFixable: boolean;
}

export interface BrochurePdfAuditReport {
  score: number;
  ready: boolean;
  preflight: BrochurePreflightReport;
  findings: BrochurePdfFinding[];
  contrastRatio: number;
  minMarginMm: number;
  webOnlyBlocksCount: number;
}

export function runBrochurePdfAudit(story: StoryMap): BrochurePdfAuditReport {
  const preflight = runBrochurePreflight(story);
  const editorial = runEditorialPreflight(story.pages || []);
  const tok = extractProjectThemeTokens(story);
  const contrastRatio = Number(measureColorContrast(tok.textColor, tok.pageBackground).toFixed(2));
  const pages = story.pages || [];

  const findings: BrochurePdfFinding[] = preflight.issues.map((i) => ({
    category: i.code === 'MISSING_MAP_ATTRIBUTION' || i.code === 'UNNUMBERED_BINDING' ? 'credits' : i.code === 'NON_A4_FORMAT' ? 'layout' : 'print',
    severity: i.severity,
    message: i.message,
    autoFixable: ['NON_A4_FORMAT', 'DYNAMIC_GALLERY', 'MISSING_MAP_ATTRIBUTION', 'UNNUMBERED_BINDING', 'MISSING_VIDEO_POSTER'].includes(i.code),
  }));

  editorial.issues.forEach((ei) => {
    if (ei.id.startsWith('low-dpi-') || ei.id.startsWith('overflow-')) {
      findings.push({
        category: ei.id.startsWith('low-dpi-') ? 'dpi' : 'layout',
        severity: ei.level === 'error' ? 'error' : 'warning',
        message: ei.message,
        autoFixable: false,
      });
    }
  });

  let minMarginMm = 20;
  let webOnlyBlocksCount = 0;
  pages.forEach((p, idx) => {
    const m = p.layout?.marginMm ?? 15;
    if (m < minMarginMm) minMarginMm = m;
    if (m < 10) {
      findings.push({ category: 'layout', severity: 'warning', message: `Page ${idx + 1} : marge d'impression trop étroite (${m} mm < 10 mm).`, autoFixable: true });
    }
    (p.blocks || []).forEach((b) => {
      if (b.type === 'button' || b.type === 'hero-nav' || b.type === 'form') webOnlyBlocksCount++;
    });
  });

  if (webOnlyBlocksCount > 0) {
    findings.push({ category: 'print', severity: 'warning', message: `${webOnlyBlocksCount} bloc(s) interactif(s) web (bouton/formulaire) exclus de l'impression PDF.`, autoFixable: true });
  }
  if (contrastRatio < 4.5) {
    findings.push({ category: 'print', severity: 'warning', message: `Contraste papier faible (${contrastRatio}:1, recommandé >= 4.5:1).`, autoFixable: false });
  }
  if ((tok.bodySizePx || 15) < 10) {
    findings.push({ category: 'print', severity: 'warning', message: 'Taille de police de corps < 10px peu lisible à l’impression.', autoFixable: true });
  }

  const penalty = findings.reduce((s, f) => s + (f.severity === 'error' ? 18 : f.severity === 'warning' ? 8 : 3), 0);
  const score = Math.max(10, Math.min(100, 100 - penalty));
  return { score, ready: preflight.ready, preflight, findings, contrastRatio, minMarginMm, webOnlyBlocksCount };
}

/** Applique les améliorations automatiques spécialisées Brochure PDF */
export async function applyBrochurePdfImprovements(
  story: StoryMap,
  options: { highResPrintCompress?: boolean } = {}
): Promise<{ story: StoryMap; appliedActions: string[] }> {
  const appliedActions: string[] = [];
  let working: StoryMap = { ...story };

  const targetFmt: 'a4-portrait' | 'a4-landscape' =
    working.pdfPageConfig?.orientation === 'landscape' || working.format === 'a4-landscape' ? 'a4-landscape' : 'a4-portrait';
  if (working.format !== 'a4-portrait' && working.format !== 'a4-landscape') {
    working.format = targetFmt;
    appliedActions.push(`Format calibré pour l'impression (${targetFmt})`);
  }

  const tok = extractProjectThemeTokens(working);
  if ((tok.bodySizePx || 15) < 11) {
    working.themeTokens = { ...DEFAULT_THEME_TOKENS, ...tok, bodySizePx: 12 };
    appliedActions.push('Taille de police minimale portée à 12px pour la lisibilité papier');
  }

  if (working.hero?.enabled && working.hero.mediaType === 'video' && !(working.hero.posterUrl || '').trim()) {
    working.hero = { ...working.hero, posterUrl: DEFAULT_HERO_PHOTO };
    appliedActions.push('Image de repli (posterUrl) ajoutée à la couverture Hero vidéo');
  }

  const cleaned = cleanStoryBoilerplate(working);
  if (cleaned.removedCount > 0) {
    working = cleaned.story;
    appliedActions.push(`${cleaned.removedCount} bloc(s) vide(s)/modèle(s) retiré(s)`);
  }

  let removedWeb = 0, fixedGal = 0, fixedCredits = 0, fixedNums = 0, fixedMargins = 0, seq = 1;
  const dims = resolveBrochureDimensions(working.pdfPageConfig, targetFmt);
  const maps = working.maps || [];

  working.pages = (working.pages || []).map((page) => {
    const pFmt = (page.layout?.format === 'a4-landscape' || page.layout?.format === 'a4-portrait') ? page.layout.format : targetFmt;
    const curMargin = page.layout?.marginMm ?? 15;
    if (curMargin < 12) fixedMargins++;
    const pHero = page.hero?.enabled && page.hero.mediaType === 'video' && !(page.hero.posterUrl || '').trim()
      ? { ...page.hero, posterUrl: DEFAULT_HERO_PHOTO }
      : page.hero;

    const nextBlocks: Block[] = [];
    for (const b of page.blocks || []) {
      if (b.type === 'button' || b.type === 'hero-nav' || b.type === 'form') { removedWeb++; continue; }
      let nb: Block = { ...b, data: { ...b.data } };
      if (nb.type === 'gallery') {
        fixedGal++;
        const raw = Array.isArray(nb.data.items) ? (nb.data.items as Array<{ url: string; caption?: string }>)
          : Array.isArray(nb.data.images) ? (nb.data.images as string[]).map((u) => ({ url: u, caption: '' }))
          : nb.data.url ? [{ url: String(nb.data.url), caption: String(nb.data.caption || '') }] : [];
        nb = { ...nb, type: 'image', data: { ...nb.data, isContactSheet: true, contactSheetItems: raw, url: raw[0]?.url || '' } };
      }
      if (nb.type === 'map' && !String(nb.data.caption || nb.data.attribution || '').trim()) {
        const sc = maps.find((m) => m.id === (nb.data.mapId || nb.binding?.mapId)) || maps[0];
        const st = String(sc?.mapStyle || '').toLowerCase();
        nb.data.caption = st.includes('esri') || st.includes('satellite') ? '© Esri, Earthstar Geographics' : st.includes('ofm') || st.includes('openfreemap') ? '© OpenFreeMap · © OpenStreetMap' : '© OpenStreetMap · © CARTO';
        fixedCredits++;
      }
      if (nb.binding && nb.type !== 'map' && !nb.binding.numberIndex) {
        nb.binding = { ...nb.binding, numberIndex: seq++ };
        fixedNums++;
      }
      nextBlocks.push(nb);
    }

    return {
      ...page,
      hero: pHero,
      layout: { ...page.layout, format: pFmt, gridColumns: page.layout?.gridColumns || dims.cols, gridRows: page.layout?.gridRows || dims.rows, marginMm: Math.max(12, curMargin) },
      blocks: nextBlocks,
    };
  });

  if (removedWeb > 0) appliedActions.push(`${removedWeb} bloc(s) web interactif(s) retiré(s) pour la mise en page PDF`);
  if (fixedGal > 0) appliedActions.push(`${fixedGal} galerie(s) convertie(s) en planche contact imprimable`);
  if (fixedCredits > 0) appliedActions.push(`${fixedCredits} attribution(s) cartographique(s) complétée(s)`);
  if (fixedNums > 0) appliedActions.push(`${fixedNums} renvoi(s) numéroté(s) synchronisé(s)`);
  if (fixedMargins > 0) appliedActions.push(`${fixedMargins} marge(s) d'impression ajustée(s) (>= 12 mm)`);

  if (options.highResPrintCompress !== false) {
    const opt = await optimizeStoryImages(working, { maxDim: 2400, quality: 0.92 });
    if (opt.compressedCount > 0) {
      working = opt.story;
      appliedActions.push(`${opt.compressedCount} image(s) optimisée(s) haute définition (300 DPI, -${Math.round(opt.savedBytes / 1024)} Ko)`);
    }
  }

  working.modified = Date.now();
  return { story: working, appliedActions };
}

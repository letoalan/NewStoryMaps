/**
 * StoryMap — Catalogue de tailles PDF paramétrables pour le module Brochure
 */

import type { GridDimensions, PageFormat, PdfPageConfig, PdfPagePreset } from '../types/grid';
import type { Page } from '../types/project';
import { getGridDimensions } from './grid';

export const PDF_PAGE_PRESETS: Record<Exclude<PdfPagePreset, 'custom'>, { label: string; w: number; h: number }> = {
  a4: { label: 'A4 (210 × 297 mm)', w: 210, h: 297 },
  a5: { label: 'A5 (148 × 210 mm)', w: 148, h: 210 },
  a3: { label: 'A3 (297 × 420 mm)', w: 297, h: 420 },
  letter: { label: 'US Letter (215,9 × 279,4 mm)', w: 215.9, h: 279.4 },
  'square-210': { label: 'Carré (210 × 210 mm)', w: 210, h: 210 },
};

function clampMm(v: unknown, fallback: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(100, Math.min(600, Math.round(n * 10) / 10));
}

export function resolveBrochureDimensions(
  pdfConfig?: PdfPageConfig | null,
  fallbackFormat: PageFormat = 'a4-portrait'
): GridDimensions & { label: string; orientation: 'portrait' | 'landscape' } {
  const base = getGridDimensions(fallbackFormat === 'a4-landscape' ? 'a4-landscape' : 'a4-portrait');
  if (!pdfConfig) {
    const ori = fallbackFormat === 'a4-landscape' ? 'landscape' : 'portrait';
    return { ...base, orientation: ori, label: `Format A4 ${ori === 'landscape' ? 'Paysage' : 'Portrait'}` };
  }
  const preset = pdfConfig.preset || 'a4';
  const rawSpec = preset === 'custom'
    ? { label: 'Personnalisé', w: clampMm(pdfConfig.customWidthMm, 210), h: clampMm(pdfConfig.customHeightMm, 297) }
    : PDF_PAGE_PRESETS[preset] || PDF_PAGE_PRESETS.a4;

  const isLand = pdfConfig.orientation === 'landscape';
  const physicalWidthMm = isLand ? Math.max(rawSpec.w, rawSpec.h) : Math.min(rawSpec.w, rawSpec.h);
  const physicalHeightMm = isLand ? Math.min(rawSpec.w, rawSpec.h) : Math.max(rawSpec.w, rawSpec.h);
  const marginMm = Math.max(5, Math.min(35, Number(pdfConfig.marginMm ?? base.marginMm)));
  const cols = physicalWidthMm >= 260 ? 8 : physicalWidthMm <= 165 ? 4 : 6;
  const rows = physicalHeightMm >= 340 ? 10 : physicalHeightMm <= 220 ? 6 : 8;

  return {
    ...base,
    cols,
    rows,
    marginMm,
    physicalWidthMm,
    physicalHeightMm,
    aspectRatio: `${physicalWidthMm} / ${physicalHeightMm}`,
    orientation: isLand ? 'landscape' : 'portrait',
    label: `${preset === 'custom' ? 'Personnalisé' : preset.toUpperCase()} ${isLand ? 'Paysage' : 'Portrait'} (${physicalWidthMm}×${physicalHeightMm} mm)`,
  };
}

/** Produit le patch StoryMap synchronisant taille PDF, orientation, marges et grille des pages (Mode Brochure) */
export function buildBrochurePdfStoryPatch(pages: Page[] | undefined, next: PdfPageConfig): {
  pdfPageConfig: PdfPageConfig;
  format: 'a4-portrait' | 'a4-landscape';
  pages?: Page[];
} {
  const format: 'a4-portrait' | 'a4-landscape' = next.orientation === 'landscape' ? 'a4-landscape' : 'a4-portrait';
  const dims = resolveBrochureDimensions(next, format);
  return {
    pdfPageConfig: next,
    format,
    ...(pages ? { pages: pages.map((p) => ({ ...p, layout: { ...p.layout, format, gridColumns: dims.cols, gridRows: dims.rows, marginMm: dims.marginMm } })) } : {}),
  };
}

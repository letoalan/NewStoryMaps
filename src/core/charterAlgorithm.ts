/**
 * StoryMap — Moteur algorithmique d'adaptation de charte graphique (Claire / Sombre / Colorée)
 */

import type { GraphicCharterDoc, CharterContextType } from '../types/graphicCharter';
import { parseHexRgb, detectCharterContext, getCharterLogoForContext } from './charterContext';
import { measureColorContrast } from './themeResolver';

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return { h: (h * 60) % 360, s, l };
}

export function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = clamp01(s), lig = clamp01(l);
  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;
  let r1 = 0, g1 = 0, b1 = 0;
  if (hue < 60) [r1, g1, b1] = [c, x, 0];
  else if (hue < 120) [r1, g1, b1] = [x, c, 0];
  else if (hue < 180) [r1, g1, b1] = [0, c, x];
  else if (hue < 240) [r1, g1, b1] = [0, x, c];
  else if (hue < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];
  const toHex = (n: number) => Math.round((n + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r1)}${toHex(g1)}${toHex(b1)}`.toUpperCase();
}

/** Ajuste la luminance d'une couleur en préservant sa teinte pour garantir un contraste WCAG minimal */
export function ensureWcagColor(fgHex: string, bgHex: string, minRatio = 4.5, preferLight = true): string {
  if (measureColorContrast(fgHex, bgHex) >= minRatio) return fgHex;
  const rgb = parseHexRgb(fgHex) || { r: 120, g: 120, b: 120 };
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const step = preferLight ? 0.04 : -0.04;
  let curL = hsl.l;
  for (let i = 0; i < 24; i++) {
    curL = clamp01(curL + step);
    const cand = hslToHex(hsl.h, Math.max(0.15, hsl.s), curL);
    if (measureColorContrast(cand, bgHex) >= minRatio) return cand;
    if (curL === 0 || curL === 1) break;
  }
  const fallbackLight = '#FFFFFF', fallbackDark = '#0F172A';
  return measureColorContrast(fallbackLight, bgHex) >= measureColorContrast(fallbackDark, bgHex) ? fallbackLight : fallbackDark;
}

function resolveLogoMetadata(source: GraphicCharterDoc, targetCtx: CharterContextType) {
  const existingVars = source.logo?.variants || {};
  const chosen = getCharterLogoForContext(source, targetCtx)
    || existingVars.primary
    || existingVars.light
    || existingVars.dark
    || null;
  return {
    ...source.logo,
    variants: {
      primary: existingVars.primary ?? (targetCtx === 'light' ? chosen : null),
      light: existingVars.light ?? (targetCtx === 'dark' ? chosen : null),
      dark: existingVars.dark ?? (targetCtx === 'colored' ? chosen : null),
    },
  };
}

function buildLightVariant(source: GraphicCharterDoc): GraphicCharterDoc {
  const pRgb = parseHexRgb(source.colors.primary) || { r: 11, g: 127, b: 176 };
  const pHsl = rgbToHsl(pRgb.r, pRgb.g, pRgb.b);
  const background = '#FFFFFF';
  const surface = hslToHex(pHsl.h, Math.min(0.16, pHsl.s * 0.25), 0.96);
  const primary = ensureWcagColor(source.colors.primary, background, 3.2, false);
  const secondary = ensureWcagColor(source.colors.secondary || source.colors.primary, background, 3.0, false);
  const text = ensureWcagColor(hslToHex(pHsl.h, Math.min(0.28, pHsl.s * 0.4), 0.18), background, 7.0, false);
  return {
    ...source,
    context: 'light',
    logo: resolveLogoMetadata(source, 'light'),
    colors: { primary, secondary, accent: source.colors.accent || primary, text, background, surface },
  };
}

function buildDarkVariant(source: GraphicCharterDoc): GraphicCharterDoc {
  const pRgb = parseHexRgb(source.colors.primary) || { r: 11, g: 127, b: 176 };
  const sRgb = parseHexRgb(source.colors.secondary || source.colors.primary) || pRgb;
  const pHsl = rgbToHsl(pRgb.r, pRgb.g, pRgb.b);
  const sHsl = rgbToHsl(sRgb.r, sRgb.g, sRgb.b);

  // Fond sombre teinté dérivé de la teinte primaire (L ≈ 9%, surface L ≈ 14.5%)
  const bgSat = pHsl.s < 0.08 ? 0.14 : clamp01(Math.max(0.16, Math.min(0.36, pHsl.s * 0.45)));
  const background = hslToHex(pHsl.h, bgSat, 0.09);
  const surface = hslToHex(pHsl.h, Math.max(0.12, bgSat * 0.88), 0.145);
  const text = ensureWcagColor(hslToHex(pHsl.h, 0.16, 0.94), background, 7.0, true);
  const primary = ensureWcagColor(hslToHex(pHsl.h, Math.max(0.55, pHsl.s), Math.max(0.56, pHsl.l)), background, 4.5, true);
  const secondary = ensureWcagColor(hslToHex(sHsl.h, Math.max(0.45, sHsl.s), Math.max(0.58, sHsl.l)), background, 4.5, true);
  const accent = ensureWcagColor(source.colors.accent || primary, background, 4.5, true);

  return {
    ...source,
    context: 'dark',
    logo: resolveLogoMetadata(source, 'dark'),
    colors: { primary, secondary, accent, text, background, surface },
  };
}

function buildColoredVariant(source: GraphicCharterDoc): GraphicCharterDoc {
  const pRgb = parseHexRgb(source.colors.primary) || { r: 11, g: 127, b: 176 };
  const sRgb = parseHexRgb(source.colors.secondary || source.colors.primary) || pRgb;
  const pHsl = rgbToHsl(pRgb.r, pRgb.g, pRgb.b);
  const sHsl = rgbToHsl(sRgb.r, sRgb.g, sRgb.b);

  // Fond saturé issu de la couleur primaire assombrie pour offrir un fort impact coloré + lisibilité
  const bgSat = clamp01(Math.max(0.46, Math.min(0.78, pHsl.s || 0.6)));
  const bgLig = clamp01(Math.max(0.24, Math.min(0.38, pHsl.l > 0.48 ? 0.31 : pHsl.l)));
  const background = hslToHex(pHsl.h, bgSat, bgLig);
  const surface = hslToHex(pHsl.h, bgSat * 0.92, clamp01(bgLig - 0.05));

  const whiteC = measureColorContrast('#FFFFFF', background);
  const darkC = measureColorContrast('#0F172A', background);
  const text = whiteC >= darkC ? '#FFFFFF' : '#0F172A';
  const preferLightAccent = whiteC >= darkC;

  // Accent issu de la couleur secondaire (ou teinte complémentaire si identique au primaire)
  const hueDiff = Math.abs(sHsl.h - pHsl.h);
  const accentBaseHue = hueDiff < 18 ? (pHsl.h + 150) % 360 : sHsl.h;
  const rawPrimary = hslToHex(accentBaseHue, Math.max(0.65, sHsl.s), preferLightAccent ? 0.68 : 0.32);
  const primary = ensureWcagColor(rawPrimary, background, 4.5, preferLightAccent);
  const secondary = ensureWcagColor(hslToHex((pHsl.h + 32) % 360, 0.72, preferLightAccent ? 0.74 : 0.28), background, 3.8, preferLightAccent);

  return {
    ...source,
    context: 'colored',
    logo: resolveLogoMetadata(source, 'colored'),
    colors: { primary, secondary, accent: primary, text, background, surface },
  };
}

/**
 * Dérive algorithmiquement les 3 propositions (Claire, Sombre, Colorée) à partir d'une charte source unique.
 * Toute variante explicitement fournie dans `overrides` est préservée.
 */
export function deriveCharterVariantsAlgorithmically(
  sourceDoc: GraphicCharterDoc,
  overrides?: Partial<Record<CharterContextType, GraphicCharterDoc>>
): Record<CharterContextType, GraphicCharterDoc> {
  const sourceCtx = detectCharterContext(sourceDoc);
  const cleanSource: GraphicCharterDoc = { ...sourceDoc, context: sourceCtx };

  const light = overrides?.light
    ? { ...overrides.light, context: 'light' as const }
    : sourceCtx === 'light'
      ? { ...cleanSource, logo: resolveLogoMetadata(cleanSource, 'light') }
      : buildLightVariant(cleanSource);

  const dark = overrides?.dark
    ? { ...overrides.dark, context: 'dark' as const }
    : sourceCtx === 'dark'
      ? { ...cleanSource, logo: resolveLogoMetadata(cleanSource, 'dark') }
      : buildDarkVariant(cleanSource);

  const colored = overrides?.colored
    ? { ...overrides.colored, context: 'colored' as const }
    : sourceCtx === 'colored'
      ? { ...cleanSource, logo: resolveLogoMetadata(cleanSource, 'colored') }
      : buildColoredVariant(cleanSource);

  return { light, dark, colored };
}

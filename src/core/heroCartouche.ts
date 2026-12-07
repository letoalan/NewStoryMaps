/**
 * StoryMap — Rendu transparent du Hero et positionnement/taille bornés du logo détouré
 */

import type { HeroConfig } from '../types/theme';
import { escapeAttr } from './sanitize';

export interface HeroLogoLayout {
  xPct: number;
  yPct: number;
  sizePx: number;
  leftCss: string;
  topCss: string;
  transformCss: string;
  maxHeightCss: string;
}

export interface HeroCartoucheStyle {
  isDark: boolean;
  alignItems: 'flex-start' | 'center' | 'flex-end';
  textAlign: 'left' | 'center' | 'right';
  cartoucheBg: string;
  cartoucheBorder: string;
  cartoucheRadius: string;
  cartoucheShadow: string;
  titleColor: string;
  subtitleColor: string;
  logoPlateBg: string;
  logoPlateBorder: string;
}

export const HERO_LOGO_ANCHORS: Array<{ id: NonNullable<HeroConfig['logoPlacement']>; label: string; glyph: string; x: number; y: number }> = [
  { id: 'top-left', label: 'Haut gauche', glyph: '↖', x: 0, y: 0 },
  { id: 'top-center', label: 'Haut centre', glyph: '↑', x: 50, y: 0 },
  { id: 'top-right', label: 'Haut droite', glyph: '↗', x: 100, y: 0 },
  { id: 'center-left', label: 'Milieu gauche', glyph: '←', x: 0, y: 50 },
  { id: 'center', label: 'Centre', glyph: '⌖', x: 50, y: 50 },
  { id: 'center-right', label: 'Milieu droite', glyph: '→', x: 100, y: 50 },
  { id: 'bottom-left', label: 'Bas gauche', glyph: '↙', x: 0, y: 100 },
  { id: 'bottom-center', label: 'Bas centre', glyph: '↓', x: 50, y: 100 },
  { id: 'bottom-right', label: 'Bas droite', glyph: '↘', x: 100, y: 100 },
];

const PLACEMENT_COORDS: Record<string, [number, number]> = Object.fromEntries(
  HERO_LOGO_ANCHORS.map((a) => [a.id, [a.x, a.y]])
);

export function resetHeroLogoPlacementPatch(): Partial<HeroConfig> {
  return { logoPlacement: undefined, logoPosXPct: undefined, logoPosYPct: undefined, logoSizePx: undefined };
}

function clampRange(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Number.isFinite(v) ? v : min));
}

export function resolveHeroLogoPlacement(hero?: HeroConfig | null, compact = false): HeroLogoLayout {
  const align = hero?.contentAlign || hero?.align || 'center';
  const defaultCoord: [number, number] = align === 'right' ? [100, 0] : [0, 0];
  const preset = hero?.logoPlacement && PLACEMENT_COORDS[hero.logoPlacement];
  const xPct = clampRange(hero?.logoPlacement === 'custom' && typeof hero.logoPosXPct === 'number' ? hero.logoPosXPct : preset ? preset[0] : (hero?.logoPosXPct ?? defaultCoord[0]), 0, 100);
  const yPct = clampRange(hero?.logoPlacement === 'custom' && typeof hero.logoPosYPct === 'number' ? hero.logoPosYPct : preset ? preset[1] : (hero?.logoPosYPct ?? defaultCoord[1]), 0, 100);
  const sizePx = Math.round(clampRange(hero?.logoSizePx ?? (compact ? 42 : 56), 20, 180));
  return {
    xPct,
    yPct,
    sizePx,
    leftCss: `${xPct}%`,
    topCss: `${yPct}%`,
    transformCss: `translate(-${xPct}%, -${yPct}%)`,
    maxHeightCss: `${sizePx}px`,
  };
}

export function resolveHeroCartoucheStyle(opts: {
  hero?: HeroConfig | null;
  primaryColor?: string;
  surfaceBackground?: string;
  pageBackground?: string;
  textColor?: string;
  radiusCss?: string;
}): HeroCartoucheStyle {
  const align = opts.hero?.contentAlign || opts.hero?.align || 'center';
  const alignItems: 'flex-start' | 'center' | 'flex-end' =
    align === 'left' ? 'flex-start' : align === 'right' ? 'flex-end' : 'center';

  return {
    isDark: true,
    alignItems,
    textAlign: align,
    cartoucheBg: 'transparent',
    cartoucheBorder: 'none',
    cartoucheRadius: opts.radiusCss || '8px',
    cartoucheShadow: 'none',
    titleColor: '#ffffff',
    subtitleColor: 'rgba(255, 255, 255, 0.92)',
    logoPlateBg: 'transparent',
    logoPlateBorder: 'none',
  };
}

export function renderHeroCartoucheInnerHtml(opts: {
  cartouche: HeroCartoucheStyle;
  hero?: HeroConfig | null;
  badgeHtml?: string;
  logoUrl?: string;
  titleHtml?: string;
  subtitleHtml?: string;
  headingFont?: string;
  titleSizePx?: number;
  titleTag?: string;
  compact?: boolean;
}): string {
  const c = opts.cartouche;
  const tag = opts.titleTag || 'h1';
  const fSize = opts.titleSizePx || 24;
  const fFam = opts.headingFont ? `font-family:${escapeAttr(opts.headingFont)},sans-serif;` : '';
  const lp = resolveHeroLogoPlacement(opts.hero, opts.compact);
  const logoHtml = opts.logoUrl
    ? `<div class="hero-logo-bounds" style="position:absolute;inset:8px 12px;z-index:4;pointer-events:none;overflow:hidden;"><img class="hero-logo" src="${escapeAttr(opts.logoUrl)}" alt="Logo" style="position:absolute;left:${lp.leftCss};top:${lp.topCss};transform:${lp.transformCss};height:${lp.maxHeightCss};max-height:100%;width:auto;max-width:100%;object-fit:contain;filter:drop-shadow(0 2px 6px rgba(0,0,0,0.45));"/></div>`
    : '';
  const hHtml = opts.titleHtml
    ? `<${tag} style="margin:0;color:${c.titleColor};text-shadow:0 2px 8px rgba(0,0,0,0.65);${fFam}font-size:${fSize}px;font-weight:700;text-align:${c.textAlign};">${opts.titleHtml}</${tag}>`
    : '';
  const subHtml = opts.subtitleHtml
    ? `<p style="margin:0;font-size:${opts.compact ? '12.5px' : '14px'};font-weight:500;color:${c.subtitleColor};text-shadow:0 1px 6px rgba(0,0,0,0.65);line-height:1.4;text-align:${c.textAlign};">${opts.subtitleHtml}</p>`
    : '';
  return `${logoHtml}<div class="hero-content" style="position:relative;z-index:3;max-width:${opts.compact ? '88%' : '680px'};width:100%;display:flex;flex-direction:column;align-items:${c.alignItems};text-align:${c.textAlign};gap:${opts.compact ? '3px' : '6px'};background:transparent;">${opts.badgeHtml || ''}${hHtml}${subHtml}</div>`;
}

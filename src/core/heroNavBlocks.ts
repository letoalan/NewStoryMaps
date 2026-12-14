/**
 * StoryMap — Boutons de navigation du Hero (ancrage sous le Hero & intégration à la finalisation)
 */

import type { Block, BlockType } from '../types/project';
import type { HeroConfig, ResolvedVisualStyle } from '../types/theme';
import type { StoryMap } from '../types/story';
import { clampInt } from './sanitize';
import { renderPublishedButtonBlockHTML } from './webFormCatalog';

function getHeroRowBounds(blocks: Block[], hero?: HeroConfig | null): { bottomY: number; minX: number; maxX: number } | null {
  if (!hero?.enabled) return null;
  const heroBlock = blocks.find((b) => b.type === 'title');
  if (!heroBlock) return { bottomY: 0, minX: 0, maxX: 24 };
  const bx = clampInt(heroBlock.x, 0, 24, 0);
  const bw = clampInt(heroBlock.w, 1, 24, 1);
  const by = clampInt(heroBlock.y, 0, 24, 0);
  const bh = clampInt(heroBlock.h, 1, 24, 1);
  return { bottomY: by + bh, minX: bx, maxX: bx + bw };
}

/**
 * Indique si une cellule (x, y) est collée directement aux lignes en bas du Hero
 * (soit immédiatement sous le bandeau Hero, soit en chaîne contiguë verticale sous un autre bloc `hero-nav` collé).
 */
export function isCellAttachedBelowHero(
  blocks: Block[],
  hero: HeroConfig | null | undefined,
  x: number,
  y: number,
  excludeBlockId?: string
): boolean {
  const bounds = getHeroRowBounds(blocks, hero);
  if (!bounds) return false;
  if (x < bounds.minX || x >= bounds.maxX) return false;
  if (y === bounds.bottomY) return true;
  if (y < bounds.bottomY) return false;

  const upperNav = blocks.find(
    (b) => b.id !== excludeBlockId && b.type === 'hero-nav' && b.x <= x && x < b.x + b.w && b.y + b.h === y
  );
  if (!upperNav) return false;
  return isCellAttachedBelowHero(blocks, hero, x, upperNav.y, upperNav.id);
}

/** Retourne les types grisés dans la palette pour la cellule donnée (rétrocompatible avec la grille) */
export function getDisabledTypesForCell(
  blocks: Block[],
  hero: HeroConfig | null | undefined,
  x: number,
  y: number,
  excludeBlockId?: string
): Partial<Record<BlockType, string>> {
  return isCellAttachedBelowHero(blocks, hero, x, y, excludeBlockId)
    ? {}
    : { 'hero-nav': 'Collez cet élément directement sous le bas du Hero pour l’activer' };
}

/** Liste ordonnée des blocs `hero-nav` collés sous le Hero et destinés à y être intégrés lors de la finalisation */
export function collectAttachedHeroNavBlocks(blocks: Block[], hero?: HeroConfig | null): Block[] {
  if (!hero?.enabled) return [];
  return blocks
    .filter((b) => b.type === 'hero-nav' && isCellAttachedBelowHero(blocks, hero, b.x, b.y, b.id))
    .sort((a, b) => (a.y !== b.y ? a.y - b.y : a.x - b.x));
}

/**
 * Nombre de rangées libérées par les boutons intégrés que le bloc Hero (`title`) peut absorber.
 * Seules les rangées contiguës sous le Hero, sans autre bloc dans ses colonnes, sont comptées.
 */
export function getHeroExtraRows(blocks: Block[], hero?: HeroConfig | null): { heroId: string; extraRows: number } | null {
  if (!hero?.enabled) return null;
  const heroBlock = blocks.find((b) => b.type === 'title');
  const attached = collectAttachedHeroNavBlocks(blocks, hero);
  if (!heroBlock || attached.length === 0) return null;
  const attachedIds = new Set(attached.map((n) => n.id));
  const others = blocks.filter((b) => b.id !== heroBlock.id && !attachedIds.has(b.id));
  const navRows = new Set<number>();
  attached.forEach((n) => { for (let dy = 0; dy < n.h; dy++) navRows.add(n.y + dy); });
  const x0 = heroBlock.x, x1 = heroBlock.x + heroBlock.w;
  let extra = 0;
  for (let y = heroBlock.y + heroBlock.h; navRows.has(y); y++) {
    const blocked = others.some((b) => b.y <= y && y < b.y + b.h && b.x < x1 && b.x + b.w > x0);
    if (blocked) break;
    extra++;
  }
  return { heroId: heroBlock.id, extraRows: extra };
}

const DEFAULT_LABEL_RE = /^(bouton d[’']action|action|page|page \d+)?$/i;

/** Libellé effectif : un libellé par défaut/vide d'un bouton « Aller à une page » prend le titre de la page cible */
export function resolveHeroNavLabel(b: Block, pages?: Array<{ title?: string }> | null, curIdx = 0): string {
  const raw = String(b.data?.label || b.data?.text || '').trim();
  const trig = String(b.data?.triggerType || (b.type === 'hero-nav' ? 'page' : ''));
  if (!DEFAULT_LABEL_RE.test(raw) || trig !== 'page' || !pages?.length) return raw || 'Page';
  const act = String(b.data?.targetPageAction || 'exact');
  const idx = act === 'next' ? curIdx + 1 : act === 'prev' ? curIdx - 1 : clampInt(b.data?.targetPageIndex, 0, 99, 0);
  const title = String(pages[Math.max(0, Math.min(pages.length - 1, idx))]?.title || '').replace(/<[^>]+>/g, '').trim();
  return title || raw || `Page ${idx + 1}`;
}

/** Génère le bandeau HTML des boutons intégrés à l'intérieur du conteneur Hero */
export function renderHeroIntegratedNavHtml(
  navBlocks: Block[],
  effectiveAccent: string,
  vStyle: ResolvedVisualStyle,
  story?: Partial<StoryMap> | null,
  curIdx = 0
): string {
  if (!navBlocks || navBlocks.length === 0) return '';
  const itemsHtml = navBlocks
    .map((b) => {
      const label = resolveHeroNavLabel(b, story?.pages, curIdx);
      const btn = renderPublishedButtonBlockHTML({ ...b, data: { shape: 'pill', ...b.data, label, size: b.data?.size === 'full' ? 'md' : (b.data?.size || 'md') } }, effectiveAccent, vStyle);
      return `<div class="hero-integrated-nav-item" style="flex:0 1 auto;min-width:0;display:inline-flex;">${btn}</div>`;
    })
    .join('');

  return `<nav class="hero-integrated-nav" aria-label="Navigation du Hero" style="position:relative;z-index:4;width:100%;display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px;margin-top:12px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.22);">${itemsHtml}</nav>`;
}

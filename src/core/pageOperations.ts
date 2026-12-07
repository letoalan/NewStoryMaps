/**
 * StoryMap — Opérations sur les pages documentaires (réordonner, dupliquer, supprimer)
 * avec mise à jour automatique des cibles targetPageIndex des boutons (100 % rétrocompatible).
 */

import type { Block, Page } from '../types/project';

function remapPageButtonTargets(pages: Page[], mapIdx: (oldIdx: number) => number): Page[] {
  const maxIdx = Math.max(0, pages.length - 1);
  return pages.map((p) => ({
    ...p,
    blocks: (p.blocks || []).map((b): Block => {
      if (b.type !== 'button' && b.type !== 'hero-nav') return b;
      const trig = String(b.data?.triggerType || (b.type === 'hero-nav' ? 'page' : ''));
      const act = String(b.data?.targetPageAction || 'exact');
      if (trig !== 'page' || act === 'next' || act === 'prev') return b;
      const cur = Number(b.data?.targetPageIndex);
      if (!Number.isFinite(cur)) return b;
      const next = Math.max(0, Math.min(maxIdx, mapIdx(cur)));
      return next === cur ? b : { ...b, data: { ...b.data, targetPageIndex: next } };
    }),
  }));
}

/** Déplace une page de fromIdx vers toIdx en préservant les liens des boutons */
export function movePage(pages: Page[], fromIdx: number, toIdx: number): { pages: Page[]; nextIndex: number } {
  if (fromIdx < 0 || fromIdx >= pages.length || toIdx < 0 || toIdx >= pages.length || fromIdx === toIdx) {
    return { pages, nextIndex: Math.max(0, Math.min(pages.length - 1, fromIdx)) };
  }
  const next = [...pages];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);

  const remapped = remapPageButtonTargets(next, (old) => {
    if (old === fromIdx) return toIdx;
    if (fromIdx < toIdx && old > fromIdx && old <= toIdx) return old - 1;
    if (fromIdx > toIdx && old >= toIdx && old < fromIdx) return old + 1;
    return old;
  });
  return { pages: remapped, nextIndex: toIdx };
}

/** Duplique la page à l'index donné juste après elle, avec nouveaux IDs de page et blocs */
export function duplicatePage(pages: Page[], index: number): { pages: Page[]; nextIndex: number } {
  if (index < 0 || index >= pages.length) return { pages, nextIndex: Math.max(0, Math.min(pages.length - 1, index)) };
  const src = pages[index];
  const stamp = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  const cloned: Page = {
    ...JSON.parse(JSON.stringify(src)),
    id: `page-${stamp}`,
    title: `${(src.title || `Page ${index + 1}`).trim()} (copie)`,
    blocks: (src.blocks || []).map((b, bi) => ({
      ...JSON.parse(JSON.stringify(b)),
      id: `blk-${stamp}-${bi}`,
    })),
  };
  const next = [...pages];
  next.splice(index + 1, 0, cloned);
  const remapped = remapPageButtonTargets(next, (old) => (old > index ? old + 1 : old));
  return { pages: remapped, nextIndex: index + 1 };
}

/** Supprime la page à l'index donné (si > 1 page) et ajuste les liens des boutons */
export function deletePageAt(pages: Page[], index: number): { pages: Page[]; nextIndex: number } {
  if (pages.length <= 1 || index < 0 || index >= pages.length) {
    return { pages, nextIndex: Math.max(0, Math.min(pages.length - 1, index)) };
  }
  const next = pages.filter((_, idx) => idx !== index);
  const remapped = remapPageButtonTargets(next, (old) => (old > index ? old - 1 : Math.min(old, next.length - 1)));
  return { pages: remapped, nextIndex: Math.max(0, Math.min(index, next.length - 1)) };
}

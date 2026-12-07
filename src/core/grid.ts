/**
 * StoryMap — Moteur mathématique de grille, formats physiques et anti-collision (P2 — V06/V07)
 */

import type { Block } from '../types/project';
import type { BlockRect, GridDimensions, GridOperationResult, PageFormat } from '../types/grid';

export interface RefitResult {
  placed: Block[];
  unplaced: Block[];
  overflowCount: number;
}

export function getGridDimensions(format: PageFormat): GridDimensions {
  switch (format) {
    case 'a4-landscape':
      return {
        cols: 8, rows: 6, cellWidthPx: 112, cellHeightPx: 112, marginMm: 15, gapPx: 10,
        physicalWidthMm: 297, physicalHeightMm: 210, aspectRatio: '297 / 210',
      };
    case 'screen-16-9':
      return {
        cols: 8, rows: 5, cellWidthPx: 120, cellHeightPx: 120, marginMm: 10, gapPx: 10,
        physicalWidthMm: 338.7, physicalHeightMm: 190.5, aspectRatio: '16 / 9',
      };
    case 'responsive':
      return {
        cols: 4, rows: 8, cellWidthPx: 130, cellHeightPx: 130, marginMm: 10, gapPx: 10,
        physicalWidthMm: 180, physicalHeightMm: 320, aspectRatio: 'auto',
      };
    case 'a4-portrait':
    default:
      return {
        cols: 6, rows: 8, cellWidthPx: 108, cellHeightPx: 108, marginMm: 15, gapPx: 10,
        physicalWidthMm: 210, physicalHeightMm: 297, aspectRatio: '210 / 297',
      };
  }
}

export function isRectValid(rect: BlockRect, cols: number, rows: number): boolean {
  if (rect.w <= 0 || rect.h <= 0 || rect.x < 0 || rect.y < 0) return false;
  if (rect.x + rect.w > cols || rect.y + rect.h > rows) return false;
  const area = rect.w * rect.h;
  return area === 1 || area % 2 === 0;
}

export function hasCollision(rect: BlockRect, blocks: Block[], ignoreBlockId?: string): boolean {
  for (const b of blocks) {
    if (ignoreBlockId && b.id === ignoreBlockId) continue;
    const overlap = !(
      rect.x + rect.w <= b.x || b.x + b.w <= rect.x ||
      rect.y + rect.h <= b.y || b.y + b.h <= rect.y
    );
    if (overlap) return true;
  }
  return false;
}

export function addBlock(blocks: Block[], newBlock: Block, cols: number, rows: number): GridOperationResult {
  const rect = { x: newBlock.x, y: newBlock.y, w: newBlock.w, h: newBlock.h };
  if (!isRectValid(rect, cols, rows)) {
    return { success: false, blocks, error: 'Dimensions invalides (aire paire ou cellule unique requise).' };
  }
  if (hasCollision(rect, blocks)) {
    return { success: false, blocks, error: 'Collision avec un bloc existant.' };
  }
  return { success: true, blocks: [...blocks, newBlock] };
}

export function expandBlock(blocks: Block[], blockId: string, dir: 'right' | 'down' | 'left' | 'up', cols: number, rows: number): GridOperationResult {
  const target = blocks.find((b) => b.id === blockId);
  if (!target) return { success: false, blocks, error: 'Bloc introuvable.' };

  const getRect = (step: number): BlockRect => {
    const dx = dir === 'left' ? -step : 0, dy = dir === 'up' ? -step : 0;
    const dw = dir === 'right' || dir === 'left' ? step : 0, dh = dir === 'down' || dir === 'up' ? step : 0;
    return { x: target.x + dx, y: target.y + dy, w: target.w + dw, h: target.h + dh };
  };

  let r = getRect(1);
  if (!isRectValid(r, cols, rows) && (r.w * r.h) % 2 !== 0) r = getRect(2);
  if (!isRectValid(r, cols, rows)) return { success: false, blocks, error: 'Agrandissement impossible : hors limites ou aire non autorisée.' };
  if (hasCollision(r, blocks, blockId)) return { success: false, blocks, error: 'Agrandissement impossible : espace occupé.' };

  return { success: true, blocks: blocks.map((b) => (b.id === blockId ? { ...b, ...r } : b)) };
}

export function shrinkBlock(blocks: Block[], blockId: string): GridOperationResult {
  const target = blocks.find((b) => b.id === blockId);
  if (!target) return { success: false, blocks, error: 'Bloc introuvable.' };
  if (target.w <= 1 && target.h <= 1) {
    return { success: false, blocks, error: 'Taille minimale atteinte (1x1).' };
  }

  let bestW = target.w, bestH = target.h, found = false;
  const trySteps = target.w >= target.h
    ? [{ dw: 1, dh: 0 }, { dw: 2, dh: 0 }, { dw: 0, dh: 1 }, { dw: 0, dh: 2 }]
    : [{ dw: 0, dh: 1 }, { dw: 0, dh: 2 }, { dw: 1, dh: 0 }, { dw: 2, dh: 0 }];

  for (const s of trySteps) {
    const tw = target.w - s.dw, th = target.h - s.dh;
    if (tw >= 1 && th >= 1 && (tw * th === 1 || (tw * th) % 2 === 0)) {
      bestW = tw; bestH = th; found = true; break;
    }
  }

  if (!found) { bestW = 1; bestH = 1; }
  return { success: true, blocks: blocks.map((b) => (b.id === blockId ? { ...b, w: bestW, h: bestH } : b)) };
}

export function shrinkBlockFromDirection(blocks: Block[], blockId: string, dir: 'right' | 'down' | 'left' | 'up'): GridOperationResult {
  const t = blocks.find((b) => b.id === blockId);
  if (!t) return { success: false, blocks, error: 'Bloc introuvable.' };
  const isHoriz = dir === 'left' || dir === 'right';
  if (isHoriz && t.w <= 1) return { success: false, blocks, error: 'Largeur minimale atteinte (1 colonne).' };
  if (!isHoriz && t.h <= 1) return { success: false, blocks, error: 'Hauteur minimale atteinte (1 ligne).' };
  for (const step of [1, 2]) {
    const nw = isHoriz ? t.w - step : t.w, nh = isHoriz ? t.h : t.h - step;
    if (nw >= 1 && nh >= 1 && (nw * nh === 1 || (nw * nh) % 2 === 0)) {
      const nx = dir === 'right' ? t.x + step : t.x, ny = dir === 'down' ? t.y + step : t.y;
      return { success: true, blocks: blocks.map((b) => (b.id === blockId ? { ...b, x: nx, y: ny, w: nw, h: nh } : b)) };
    }
  }
  return { success: false, blocks, error: 'Réduction impossible dans cette direction.' };
}

export function findFirstFreeCell(blocks: Block[], cols: number, rows: number, w = 1, h = 1): BlockRect | null {
  for (let y = 0; y <= rows - h; y++) {
    for (let x = 0; x <= cols - w; x++) {
      const rect: BlockRect = { x, y, w, h };
      if (!hasCollision(rect, blocks)) return rect;
    }
  }
  return null;
}

export function duplicateBlock(blocks: Block[], blockId: string, cols: number, rows: number): GridOperationResult {
  const target = blocks.find((b) => b.id === blockId);
  if (!target) return { success: false, blocks, error: 'Bloc introuvable.' };

  const freeRect = findFirstFreeCell(blocks, cols, rows, target.w, target.h);
  if (!freeRect) {
    return { success: false, blocks, error: 'Aucun espace libre suffisant pour dupliquer ce bloc.' };
  }

  const clone: Block = {
    ...target,
    id: `block-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    x: freeRect.x,
    y: freeRect.y,
  };
  return { success: true, blocks: [...blocks, clone] };
}

export function deleteBlock(blocks: Block[], blockId: string): Block[] {
  return blocks.filter((b) => b.id !== blockId);
}

/** C02 / V06 : Replace les blocs sans collision et isole les non-placés sur grille saturée */
export function refitBlocksDetailed(blocks: Block[], cols: number, rows: number): RefitResult {
  const placed: Block[] = [];
  const unplaced: Block[] = [];
  for (const b of blocks) {
    let w = Math.max(1, Math.min(b.w, cols));
    let h = Math.max(1, Math.min(b.h, rows));
    while (w * h > 1 && (w * h) % 2 !== 0 && w > 1) w--;
    while (w * h > 1 && (w * h) % 2 !== 0 && h > 1) h--;

    let x = Math.max(0, Math.min(b.x, cols - w));
    let y = Math.max(0, Math.min(b.y, rows - h));

    if (hasCollision({ x, y, w, h }, placed)) {
      let free = findFirstFreeCell(placed, cols, rows, w, h);
      while (!free && (w > 1 || h > 1)) {
        if (w >= h && w > 1) w--;
        else if (h > 1) h--;
        if (w * h > 1 && (w * h) % 2 !== 0) continue;
        free = findFirstFreeCell(placed, cols, rows, w, h);
      }
      if (free) {
        placed.push({ ...b, x: free.x, y: free.y, w, h });
      } else {
        unplaced.push(b);
      }
    } else {
      placed.push({ ...b, x, y, w, h });
    }
  }
  return { placed, unplaced, overflowCount: unplaced.length };
}

export function refitBlocksToGrid(blocks: Block[], cols: number, rows: number): Block[] {
  return refitBlocksDetailed(blocks, cols, rows).placed;
}

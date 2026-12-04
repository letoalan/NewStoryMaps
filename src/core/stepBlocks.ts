/**
 * StoryMap — Modèle et migration de grille par blocs pour les étapes StoryMap (Mode 1)
 */

import type { Step, StepMedia } from '../types/step';
import type { Block } from '../types/project';
import { BLOCK_CATALOG, type BlockCatalogItem } from './blockCatalog';

export const STEP_GRID_COLS = 4;
export const STEP_GRID_ROWS = 5;

const ALLOWED_STEP_BLOCK_TYPES = new Set([
  'text',
  'title',
  'callout',
  'image',
  'gallery',
  'table',
  'legend',
  'source',
]);

export const STEP_BLOCK_CATALOG: BlockCatalogItem[] = BLOCK_CATALOG.filter((item) =>
  ALLOWED_STEP_BLOCK_TYPES.has(item.type)
);

function isMeaningfulHtml(raw?: string): boolean {
  if (!raw) return false;
  const plain = raw.replace(/<[^>]+>/g, '').trim();
  return plain.length > 0 && plain !== '<p></p>';
}

/**
 * Retourne les blocs d'une étape :
 * - Si `step.blocks` est déjà défini (même vide pour une nouvelle étape vierge), on le conserve tel quel.
 * - Sinon (étape historique ou importée via CSV), migration automatique en 1 bloc média + 1 bloc texte.
 */
export function resolveStepBlocks(step: Step): Block[] {
  if (Array.isArray(step.blocks)) return step.blocks;

  const migrated: Block[] = [];
  let nextY = 0;

  if (step.media?.url) {
    migrated.push({
      id: `${step.id}-blk-img`,
      type: 'image',
      x: 0,
      y: nextY,
      w: STEP_GRID_COLS,
      h: 2,
      data: {
        url: step.media.url,
        caption: step.media.caption || '',
        alt: step.media.alt || step.title || '',
      },
    });
    nextY = 2;
  }

  if (isMeaningfulHtml(step.description)) {
    migrated.push({
      id: `${step.id}-blk-txt`,
      type: 'text',
      x: 0,
      y: nextY,
      w: STEP_GRID_COLS,
      h: nextY === 0 ? 3 : 2,
      data: { text: step.description },
    });
  }

  return migrated;
}

/**
 * Synthétise `description` et `media` depuis `blocks` pour préserver la compatibilité JSON v2 et exports.
 */
export function syncLegacyStepFieldsFromBlocks(blocks: Block[]): { description: string; media?: StepMedia } {
  const texts = blocks
    .filter((b) => ['text', 'callout', 'title', 'legend', 'source'].includes(b.type))
    .map((b) => String(b.data?.text || '').trim())
    .filter(Boolean);

  const imgBlock = blocks.find((b) => b.type === 'image' || b.type === 'gallery');
  const firstImgUrl = imgBlock
    ? String(
        imgBlock.data?.url ||
          (Array.isArray(imgBlock.data?.images) ? imgBlock.data.images[0] : '') ||
          ''
      )
    : '';

  return {
    description: texts.join('\n'),
    media: firstImgUrl
      ? {
          type: 'image',
          url: firstImgUrl,
          caption: String(imgBlock?.data?.caption || ''),
          alt: String(imgBlock?.data?.alt || ''),
        }
      : undefined,
  };
}

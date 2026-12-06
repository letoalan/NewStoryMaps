/**
 * StoryMap — Types du moteur de grille et de mise en page physique (P2 — V06/V07)
 */

import type { Block } from './project';

export interface GridCell {
  x: number;
  y: number;
  occupiedBy?: string; // Block ID
}

export interface GridDimensions {
  cols: number;
  rows: number;
  cellWidthPx: number;
  cellHeightPx: number;
  marginMm: number;
  gapPx: number;
  physicalWidthMm: number;
  physicalHeightMm: number;
  aspectRatio: string;
}

export type PageFormat = 'a4-portrait' | 'a4-landscape' | 'screen-16-9' | 'responsive';

export type PdfPagePreset = 'a4' | 'a5' | 'a3' | 'letter' | 'square-210' | 'custom';

export interface PdfPageConfig {
  preset: PdfPagePreset;
  orientation: 'portrait' | 'landscape';
  customWidthMm?: number;
  customHeightMm?: number;
  marginMm?: number;
}

export interface BlockRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface GridOperationResult {
  success: boolean;
  blocks: Block[];
  error?: string;
}

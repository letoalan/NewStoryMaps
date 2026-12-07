/**
 * StoryMap — Grille vierge par blocs pour le panneau d'étape StoryMap (Mode 1)
 */

import React, { useState } from 'react';
import { Block, BlockType } from '../../types/project';
import { StoryMap } from '../../types/story';
import { BlockVisualOverride } from '../../types/theme';
import { STEP_GRID_COLS, STEP_GRID_ROWS, STEP_BLOCK_CATALOG } from '../../core/stepBlocks';
import { addBlock, expandBlock, shrinkBlock, shrinkBlockFromDirection, duplicateBlock, deleteBlock } from '../../core/grid';
import { convertBlockTypePreservingContent } from '../../core/blockCatalog';
import { resolveVisualStyle } from '../../core/themeResolver';
import { BlockContextMenu } from '../document/BlockContextMenu';
import { EmptyCellMenu } from '../document/EmptyCellMenu';
import { BlockRenderer } from '../document/BlockRenderer';
import { BlockInspectorModal } from '../dialogs/BlockInspectorModal';
import { Plus } from 'lucide-react';

interface StepBlockGridProps {
  story: StoryMap;
  blocks: Block[];
  isEditable?: boolean;
  onChangeBlocks?: (blocks: Block[]) => void;
}

export const StepBlockGrid: React.FC<StepBlockGridProps> = ({
  story,
  blocks,
  isEditable = true,
  onChangeBlocks,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeEmptyCell, setActiveEmptyCell] = useState<{ x: number; y: number; anchorEl: HTMLElement | null } | null>(null);
  const [inspectedBlock, setInspectedBlock] = useState<{ id: string; tab: 'content' | 'replace' | 'style' } | null>(null);

  const cols = STEP_GRID_COLS;
  const rows = STEP_GRID_ROWS;
  const baseStyle = resolveVisualStyle(story, null, null, isEditable ? 'editor' : 'web-interactive');

  const occupied: Array<Array<Block | null>> = Array.from({ length: rows }, () => Array.from({ length: cols }, () => null));
  blocks.forEach((b) => {
    for (let dy = 0; dy < b.h && b.y + dy < rows; dy++) {
      for (let dx = 0; dx < b.w && b.x + dx < cols; dx++) occupied[b.y + dy][b.x + dx] = b;
    }
  });

  const emit = (next: Block[]) => onChangeBlocks?.(next);

  const handleAdd = (x: number, y: number, type: BlockType) => {
    const seed = convertBlockTypePreservingContent(
      { id: `sblk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, type: 'text', x, y, w: cols - x >= 2 ? 2 : 1, h: 1, data: { text: '' } },
      type
    );
    const res = addBlock(blocks, seed, cols, rows);
    if (res.success) { emit(res.blocks); setSelectedId(seed.id); setActiveEmptyCell(null); }
    else {
      const fallback = { ...seed, w: 1, h: 1 };
      const r2 = addBlock(blocks, fallback, cols, rows);
      if (r2.success) { emit(r2.blocks); setSelectedId(fallback.id); setActiveEmptyCell(null); }
      else if (r2.error) alert(r2.error);
    }
  };

  const handleUpdateData = (id: string, patch: Record<string, unknown>) =>
    emit(blocks.map((b) => (b.id === id ? { ...b, data: { ...b.data, ...patch } } : b)));
  const handleTypeChange = (id: string, t: BlockType) =>
    emit(blocks.map((b) => (b.id === id ? convertBlockTypePreservingContent(b, t) : b)));
  const handleStyle = (id: string, ov?: BlockVisualOverride) =>
    emit(blocks.map((b) => (b.id !== id ? b : !ov || ov.styleMode === 'inherit' ? { ...b, styleOverride: undefined } : { ...b, styleOverride: ov })));
  const handleExpand = (id: string, dir: 'right' | 'down' | 'left' | 'up') => {
    const r = expandBlock(blocks, id, dir, cols, rows);
    if (r.success) emit(r.blocks); else if (r.error) alert(r.error);
  };
  const handleShrink = (id: string, dir?: 'right' | 'down' | 'left' | 'up') => {
    const r = dir ? shrinkBlockFromDirection(blocks, id, dir) : shrinkBlock(blocks, id);
    if (r.success) emit(r.blocks); else if (r.error) alert(r.error);
  };
  const handleDuplicate = (id: string) => { const r = duplicateBlock(blocks, id, cols, rows); if (r.success) emit(r.blocks); else if (r.error) alert(r.error); };
  const handleDelete = (id: string) => {
    emit(deleteBlock(blocks, id));
    if (selectedId === id) setSelectedId(null);
    if (inspectedBlock?.id === id) setInspectedBlock(null);
  };

  const activeInspected = inspectedBlock ? blocks.find((b) => b.id === inspectedBlock.id) || null : null;

  return (
    <div
      style={{
        display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gridAutoRows: isEditable ? 'minmax(58px, auto)' : 'minmax(44px, auto)',
        gap: '6px', position: 'relative', width: '100%', minHeight: isEditable ? `${rows * 62}px` : undefined,
      }}
      onClick={() => { if (isEditable) { setSelectedId(null); setActiveEmptyCell(null); } }}
    >
      {isEditable && Array.from({ length: rows }).map((_, y) =>
        Array.from({ length: cols }).map((__, x) => {
          const isOcc = Boolean(occupied[y][x]);
          const isCur = activeEmptyCell?.x === x && activeEmptyCell?.y === y;
          return (
            <div
              key={`scell-${x}-${y}`}
              style={{
                gridColumn: x + 1, gridRow: y + 1, minHeight: '58px',
                border: isOcc ? 'none' : `1px dashed ${baseStyle.borderColor || 'rgba(148,163,184,0.35)'}`,
                borderRadius: baseStyle.radiusCss || '8px', display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
            >
              {!isOcc && (
                <>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    style={{ opacity: isCur ? 0.95 : 0.45, width: '26px', height: '26px', borderRadius: '50%' }}
                    title={`Ajouter un bloc en (${x + 1}, ${y + 1})`}
                    onClick={(e) => { e.stopPropagation(); setActiveEmptyCell({ x, y, anchorEl: e.currentTarget }); }}
                  >
                    <Plus size={14} />
                  </button>
                  {isCur && (
                    <EmptyCellMenu
                      x={x} y={y} anchorEl={activeEmptyCell.anchorEl} mode="rich-document"
                      customItems={STEP_BLOCK_CATALOG}
                      onSelectType={(t) => handleAdd(x, y, t)}
                      onClose={() => setActiveEmptyCell(null)}
                    />
                  )}
                </>
              )}
            </div>
          );
        })
      )}

      {blocks.map((b) => {
        const isSel = isEditable && selectedId === b.id;
        const bStyle = resolveVisualStyle(story, null, b, isEditable ? 'editor' : 'web-interactive');
        return (
          <div
            key={b.id}
            style={{
              gridColumn: `${b.x + 1} / span ${b.w}`,
              gridRow: `${b.y + 1} / span ${b.h}`,
              position: 'relative',
              zIndex: isSel ? 30 : 10,
              outline: isEditable ? (isSel ? '2px solid var(--accent)' : '1px dashed rgba(148,163,184,0.45)') : 'none',
              outlineOffset: '1px',
              borderRadius: bStyle.radiusCss,
              background: bStyle.surfaceCssBackground,
              border: bStyle.borderCss,
              color: bStyle.textColor,
              minWidth: 0,
              minHeight: b.type === 'image' || b.type === 'gallery' ? `${b.h * 64}px` : undefined,
              padding: bStyle.paddingCss,
              boxSizing: 'border-box',
            }}
            onClick={(e) => { e.stopPropagation(); if (isEditable) setSelectedId(b.id); }}
          >
            {isSel && (
              <BlockContextMenu
                block={b} mode="rich-document" customItems={STEP_BLOCK_CATALOG}
                onChangeType={(t) => handleTypeChange(b.id, t)}
                onExpand={(d) => handleExpand(b.id, d)}
                onShrink={(d) => handleShrink(b.id, d)}
                onDuplicate={() => handleDuplicate(b.id)}
                onDelete={() => handleDelete(b.id)}
                onOpenInspector={(tab) => setInspectedBlock({ id: b.id, tab })}
              />
            )}
            <BlockRenderer
              block={b}
              onChange={(p) => handleUpdateData(b.id, p)}
              isEditable={isEditable}
              visualStyle={bStyle}
              mode="storymap"
            />
          </div>
        );
      })}

      <BlockInspectorModal
        isOpen={Boolean(activeInspected)}
        block={activeInspected}
        mode="storymap"
        customItems={STEP_BLOCK_CATALOG}
        initialTab={inspectedBlock?.tab || 'content'}
        onClose={() => setInspectedBlock(null)}
        onUpdateData={handleUpdateData}
        onChangeType={handleTypeChange}
        onUpdateStyle={handleStyle}
      />
    </div>
  );
};

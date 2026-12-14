/**
 * StoryMap — Grille de mise en page documentaire (P2 / N1 / N2)
 */

import React, { useState, useEffect } from 'react';
import { Block, BlockType, Page, ProjectMode } from '../../types/project';
import { Story } from '../../types/story';
import { PageFormat } from '../../types/grid';
import { BlockVisualOverride, HeroConfig, OutputProfile } from '../../types/theme';
import { getGridDimensions, expandBlock, shrinkBlock, shrinkBlockFromDirection, duplicateBlock, deleteBlock, addBlock } from '../../core/grid';
import { resolveBrochureDimensions } from '../../core/pdfPageFormats';
import { convertBlockTypePreservingContent } from '../../core/blockCatalog';
import { collectAttachedHeroNavBlocks, getDisabledTypesForCell, getHeroExtraRows, isCellAttachedBelowHero, resolveHeroNavLabel } from '../../core/heroNavBlocks';
import { resolveVisualStyle } from '../../core/themeResolver';
import { HeroSection } from './HeroSection';
import { HeroNavPreviewBar } from './HeroNavPreviewBar';
import { BlockContextMenu } from './BlockContextMenu';
import { EmptyCellMenu } from './EmptyCellMenu';
import { BlockRenderer } from './BlockRenderer';
import { BlockInspectorModal } from '../dialogs/BlockInspectorModal';
import { Plus } from 'lucide-react';

interface PageGridProps {
  format: PageFormat;
  blocks: Block[];
  onChangeBlocks: (blocks: Block[]) => void;
  onOpenBinding?: (block: Block) => void;
  isEditable?: boolean;
  story?: Partial<Story> | null;
  page?: Partial<Page> | null;
  hero?: HeroConfig | null;
  onUpdateHero?: (patch: Partial<HeroConfig>) => void;
  mode?: ProjectMode;
  outputProfile?: OutputProfile;
  viewportWidthPx?: number;
  hideHeroBlocks?: boolean;
}

export const PageGrid: React.FC<PageGridProps> = ({
  format, blocks, onChangeBlocks, onOpenBinding, isEditable = true, story, page, hero, onUpdateHero, mode, outputProfile, viewportWidthPx, hideHeroBlocks = false,
}) => {
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [activeEmptyCell, setActiveEmptyCell] = useState<{ x: number; y: number; anchorEl: HTMLElement | null } | null>(null);
  const [inspectedBlock, setInspectedBlock] = useState<{ id: string; tab: 'content' | 'replace' | 'style' } | null>(null);

  const effectiveMode: ProjectMode = mode || story?.mode || 'rich-document';
  const effectiveProfile: OutputProfile = outputProfile || (isEditable ? 'editor' : 'web-interactive');
  const pageStyle = resolveVisualStyle(story, page, null, effectiveProfile);
  const baseDims = effectiveMode === 'brochure' && story?.pdfPageConfig ? resolveBrochureDimensions(story.pdfPageConfig, format) : getGridDimensions(format);
  const { cols, rows, gapPx, marginMm, aspectRatio } = baseDims;
  const isResp = format === 'responsive' && effectiveMode !== 'brochure';
  const gridWidth = viewportWidthPx ? `${viewportWidthPx}px` : isResp ? '100%' : format === 'screen-16-9' ? '1240px' : format === 'a4-landscape' ? '1180px' : '740px';

  useEffect(() => { setActiveEmptyCell(null); }, [format, page?.id]);

  const occupiedMatrix: Array<Array<Block | null>> = Array.from({ length: rows }, () => Array.from({ length: cols }, () => null));
  blocks.forEach((b) => {
    for (let dy = 0; dy < b.h && b.y + dy < rows; dy++)
      for (let dx = 0; dx < b.w && b.x + dx < cols; dx++) occupiedMatrix[b.y + dy][b.x + dx] = b;
  });

  const handleUpdateBlockData = (id: string, patch: Record<string, unknown>) => {
    onChangeBlocks(blocks.map((b) => (b.id === id ? { ...b, data: { ...b.data, ...patch } } : b)));
  };

  const handleTypeChange = (id: string, targetType: BlockType) => {
    const cur = blocks.find((b) => b.id === id);
    if (cur && targetType === 'hero-nav' && !isCellAttachedBelowHero(blocks, hero, cur.x, cur.y, cur.id)) return;
    onChangeBlocks(blocks.map((b) => (b.id === id ? convertBlockTypePreservingContent(b, targetType) : b)));
  };

  const handleStyleChange = (id: string, styleOverride?: BlockVisualOverride) => {
    onChangeBlocks(blocks.map((b) => {
      if (b.id !== id) return b;
      const next = { ...b };
      if (!styleOverride || styleOverride.styleMode === 'inherit') delete next.styleOverride;
      else next.styleOverride = styleOverride;
      return next;
    }));
  };

  const handleExpand = (blockId: string, dir: 'right' | 'down' | 'left' | 'up') => {
    const res = expandBlock(blocks, blockId, dir, cols, rows);
    if (res.success) onChangeBlocks(res.blocks); else if (res.error) alert(res.error);
  };
  const handleShrink = (blockId: string, dir?: 'right' | 'down' | 'left' | 'up') => {
    const res = dir ? shrinkBlockFromDirection(blocks, blockId, dir) : shrinkBlock(blocks, blockId);
    if (res.success) onChangeBlocks(res.blocks); else if (res.error) alert(res.error);
  };
  const handleDuplicate = (blockId: string) => {
    const res = duplicateBlock(blocks, blockId, cols, rows);
    if (res.success) { onChangeBlocks(res.blocks); const c = res.blocks[res.blocks.length - 1]; if (c) setSelectedBlockId(c.id); }
    else if (res.error) alert(res.error);
  };
  const handleDelete = (blockId: string) => {
    onChangeBlocks(deleteBlock(blocks, blockId));
    if (selectedBlockId === blockId) setSelectedBlockId(null);
    if (inspectedBlock?.id === blockId) setInspectedBlock(null);
  };
  const handleReset = (blockId: string) => {
    onChangeBlocks(blocks.map((b) => (b.id === blockId ? { ...b, w: 1, h: 1, styleOverride: undefined, binding: undefined, data: b.type === 'table' ? { rows: [['-']] } : { text: '' } } : b)));
  };

  const handleAddBlockToCell = (x: number, y: number, type: BlockType) => {
    if (type === 'hero-nav' && !isCellAttachedBelowHero(blocks, hero, x, y)) return;
    const seed = convertBlockTypePreservingContent({ id: `block-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, type: 'text', x, y, w: 1, h: 1, data: { text: '' } }, type);
    const res = addBlock(blocks, seed, cols, rows);
    if (res.success) { onChangeBlocks(res.blocks); setSelectedBlockId(seed.id); setActiveEmptyCell(null); }
    else if (res.error) alert(res.error);
  };

  const activeInspectedBlock = inspectedBlock ? blocks.find((b) => b.id === inspectedBlock.id) || null : null;
  const attachedHeroNav = !isEditable && effectiveMode !== 'brochure' ? collectAttachedHeroNavBlocks(blocks, hero) : [];
  const attachedNavIds = new Set(attachedHeroNav.map((n) => n.id));
  const curPageIdx = Math.max(0, (story?.pages || []).findIndex((p) => p.id === page?.id));
  const heroBottomNode = attachedHeroNav.length > 0 ? <HeroNavPreviewBar navBlocks={attachedHeroNav} visualStyle={pageStyle} pages={story?.pages} curIdx={curPageIdx} /> : undefined;
  const visibleBlocks = blocks.filter((b) => !attachedNavIds.has(b.id) && !(hideHeroBlocks && hero?.enabled && b.type === 'title' && b.y === 0));
  const rowShift = !isEditable && (hideHeroBlocks || attachedNavIds.size > 0) && visibleBlocks.length > 0 ? Math.min(...visibleBlocks.map((b) => b.y)) : 0;
  const heroExt = !isEditable && !hideHeroBlocks && effectiveMode !== 'brochure' ? getHeroExtraRows(blocks, hero) : null;

  return (
    <div
      className="page-grid-container"
      style={{
        '--charter-primary': pageStyle.primaryColor, '--charter-secondary': pageStyle.secondaryColor,
        '--charter-text': pageStyle.textColor, '--charter-background': pageStyle.pageBackground, '--charter-surface': pageStyle.surfaceBackground,
        display: isResp ? 'block' : 'inline-block', alignSelf: isResp && !viewportWidthPx ? 'stretch' : undefined, padding: isResp ? '18px' : `${marginMm}mm`, background: pageStyle.pageBackground, color: pageStyle.textColor, fontFamily: pageStyle.bodyFont, boxShadow: 'var(--shadow-lg)', borderRadius: pageStyle.radiusCss, position: 'relative', userSelect: 'none', aspectRatio: isResp ? 'auto' : aspectRatio, width: gridWidth, maxWidth: '100%', boxSizing: 'border-box'
      } as React.CSSProperties}
      onClick={() => { setSelectedBlockId(null); setActiveEmptyCell(null); }}
    >
      {!hideHeroBlocks && hero?.enabled && !blocks.some((b) => b.type === 'title') && (
        <div style={{ width: '100%', marginBottom: `${gapPx}px` }}>
          <HeroSection hero={hero} fallbackTitle={page?.title || story?.title} fallbackSubtitle={story?.subtitle} fallbackLogo={story?.brand?.logo} outputProfile={effectiveProfile} isEditable={isEditable} onUpdateHero={onUpdateHero} charterColor={pageStyle.primaryColor} heroBottomNode={heroBottomNode} />
        </div>
      )}
      <div className="page-grid" style={{ display: 'grid', gridTemplateColumns: `repeat(${viewportWidthPx && viewportWidthPx <= 480 ? 1 : viewportWidthPx && viewportWidthPx <= 820 ? 2 : cols}, minmax(0, 1fr))`, gridTemplateRows: isResp ? 'none' : `repeat(${rows}, minmax(0, 1fr))`, gridAutoRows: isResp ? (isEditable ? 'minmax(72px, auto)' : 'minmax(64px, auto)') : undefined, gap: `${gapPx}px`, position: 'relative', width: '100%', height: isResp ? 'auto' : '100%', boxSizing: 'border-box' }}>
        {isEditable && Array.from({ length: rows }).map((_, y) =>
          Array.from({ length: cols }).map((__, x) => {
            const isOccupied = !!occupiedMatrix[y][x], isCurrentActive = activeEmptyCell?.x === x && activeEmptyCell?.y === y;
            return (
              <div key={`cell-${x}-${y}`} style={{ gridColumn: x + 1, gridRow: y + 1, border: isOccupied ? 'none' : `1px dashed ${pageStyle.borderColor || 'rgba(148, 163, 184, 0.35)'}`, borderRadius: pageStyle.radiusCss, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {!isOccupied && (<>
                  <button type="button" className="btn btn-ghost btn-icon" style={{ opacity: isCurrentActive ? 0.9 : 0.4, borderRadius: '50%', width: '28px', height: '28px', color: pageStyle.textColor }} title={`Ajouter un bloc en (${x + 1}, ${y + 1})`} onClick={(e) => { e.stopPropagation(); setActiveEmptyCell({ x, y, anchorEl: e.currentTarget }); }}><Plus size={16} /></button>
                  {isCurrentActive && <EmptyCellMenu x={x} y={y} anchorEl={activeEmptyCell.anchorEl} mode={effectiveMode} disabledTypes={getDisabledTypesForCell(blocks, hero, x, y)} onSelectType={(t) => handleAddBlockToCell(x, y, t)} onClose={() => setActiveEmptyCell(null)} />}
                </>)}
              </div>
            );
          })
        )}

        {visibleBlocks.map((b) => {
          const isSelected = selectedBlockId === b.id, isHero = b.type === 'title' && Boolean(hero?.enabled);
          const bStyle = resolveVisualStyle(story, page, b, effectiveProfile);
          const editorOutline = isEditable ? (isSelected ? '2px solid var(--accent)' : bStyle.showEditorGuide ? '1px dashed rgba(148, 163, 184, 0.55)' : 'none') : 'none';

          const extraRows = heroExt && heroExt.heroId === b.id ? heroExt.extraRows : 0;
          const gCol = isResp && viewportWidthPx && viewportWidthPx <= 480 ? '1 / -1' : isResp && viewportWidthPx && viewportWidthPx <= 820 ? 'span 2 / span 2' : `${b.x + 1} / span ${b.w}`;
          const gRow = isResp && viewportWidthPx && viewportWidthPx <= 820 ? 'auto' : `${Math.max(0, b.y - rowShift) + 1} / span ${b.h + extraRows}`;

          return (
            <div
              key={b.id} data-block-id={b.id} data-style-mode={b.styleOverride?.styleMode || 'inherit'}
              style={{ gridColumn: gCol, gridRow: gRow, position: 'relative', zIndex: isSelected ? 30 : (typeof b.zIndex === 'number' ? 10 + b.zIndex : 10), outline: editorOutline, outlineOffset: '2px', borderRadius: bStyle.radiusCss, background: isHero ? 'transparent' : bStyle.surfaceCssBackground, border: isHero ? 'none' : bStyle.borderCss, boxShadow: bStyle.shadowCss, color: bStyle.textColor, overflow: 'visible', minWidth: 0, minHeight: 0, boxSizing: 'border-box' }}
              onClick={(e) => { e.stopPropagation(); if (isEditable) setSelectedBlockId(b.id); }}
            >
              {isSelected && isEditable && (
                <BlockContextMenu
                  block={b} mode={effectiveMode} disabledTypes={getDisabledTypesForCell(blocks, hero, b.x, b.y, b.id)} onChangeType={(t) => handleTypeChange(b.id, t)}
                  onExpand={(d) => handleExpand(b.id, d)} onShrink={(d) => handleShrink(b.id, d)}
                  onDuplicate={() => handleDuplicate(b.id)} onDelete={() => handleDelete(b.id)}
                  onReset={() => handleReset(b.id)}
                  onOpenBinding={onOpenBinding ? () => onOpenBinding(b) : undefined}
                  onOpenInspector={(tab) => setInspectedBlock({ id: b.id, tab })}
                />
              )}
              <div style={{ width: '100%', height: '100%', minWidth: 0, minHeight: 0, overflow: isHero ? 'hidden' : 'auto', borderRadius: bStyle.radiusCss, padding: isHero ? 0 : bStyle.paddingCss, color: bStyle.textColor, fontFamily: bStyle.bodyFont, boxSizing: 'border-box' }}>
                <BlockRenderer block={b.type === 'hero-nav' ? { ...b, data: { ...b.data, label: resolveHeroNavLabel(b, story?.pages, curPageIdx) } } : b} onChange={(p) => handleUpdateBlockData(b.id, p)} isEditable={isEditable} visualStyle={bStyle} hero={hero} onUpdateHero={onUpdateHero} subtitle={story?.subtitle} storyTitle={story?.title} mode={effectiveMode} heroBottomNode={isHero ? heroBottomNode : undefined} />
              </div>
            </div>
          );
        })}
      </div>

      <BlockInspectorModal
        isOpen={!!activeInspectedBlock} block={activeInspectedBlock} mode={effectiveMode}
        disabledTypes={activeInspectedBlock ? getDisabledTypesForCell(blocks, hero, activeInspectedBlock.x, activeInspectedBlock.y, activeInspectedBlock.id) : undefined}
        initialTab={inspectedBlock?.tab || 'content'} onClose={() => setInspectedBlock(null)}
        onUpdateData={handleUpdateBlockData} onChangeType={handleTypeChange} onUpdateStyle={handleStyleChange}
        onResetBlock={handleReset} onOpenBinding={activeInspectedBlock && onOpenBinding ? () => onOpenBinding(activeInspectedBlock) : undefined}
      />
    </div>
  );
};

/**
 * StoryMap — Barre contextuelle d'actions sur un bloc sélectionné (G03 / G06 / H05 / N1)
 *
 * Barre courte : Modifier contenu, Remplacer type (palette), Style, Lier,
 * Agrandir/Réduire, Dupliquer, Supprimer.
 *
 * La barre est rendue dans un portail (document.body) et positionnée selon sa taille réelle
 * pour rester entièrement visible, quel que soit l'emplacement du bloc (colonne de droite, haut, bas).
 */

import React, { useState, useRef, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { Block, BlockType, ProjectMode } from '../../types/project';
import { getAvailableCatalogItems, BlockCatalogItem } from '../../core/blockCatalog';
import { EmptyCellMenu } from './EmptyCellMenu';
import { ArrowRight, ArrowLeft, ArrowUp, ArrowDown, Copy, Trash2, Link2, Sliders, Edit3, RefreshCw, RotateCcw } from 'lucide-react';

const BAR_GAP = 4, EDGE_PAD = 8, TOP_SAFE = 64;

interface BlockContextMenuProps {
  block: Block;
  mode?: ProjectMode;
  customItems?: BlockCatalogItem[];
  disabledTypes?: Partial<Record<BlockType, string>>;
  onChangeType: (type: BlockType) => void;
  onExpand: (dir: 'right' | 'down' | 'left' | 'up') => void;
  onShrink: (dir?: 'right' | 'down' | 'left' | 'up') => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onReset?: () => void;
  onOpenBinding?: () => void;
  onOpenInspector?: (tab: 'content' | 'replace' | 'style') => void;
}

export const BlockContextMenu: React.FC<BlockContextMenuProps> = ({
  block,
  mode = 'rich-document',
  customItems,
  disabledTypes,
  onChangeType,
  onExpand,
  onShrink,
  onDuplicate,
  onDelete,
  onReset,
  onOpenBinding,
  onOpenInspector,
}) => {
  const [isReplacePaletteOpen, setIsReplacePaletteOpen] = useState(false);
  const replaceBtnRef = useRef<HTMLButtonElement | null>(null);
  const anchorRef = useRef<HTMLSpanElement | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const availableItems = customItems || getAvailableCatalogItems(mode);

  useLayoutEffect(() => {
    const place = () => {
      const host = anchorRef.current?.parentElement;
      const bar = barRef.current;
      if (!host || !bar) return;
      const r = host.getBoundingClientRect();
      const w = bar.offsetWidth, h = bar.offsetHeight;
      const vw = window.innerWidth, vh = window.innerHeight;
      let left = r.left;
      if (left + w > vw - EDGE_PAD) left = r.right - w;
      left = Math.max(EDGE_PAD, Math.min(left, vw - w - EDGE_PAD));
      let top = r.top - h - BAR_GAP;
      if (top < TOP_SAFE) top = r.bottom + BAR_GAP;
      if (top + h > vh - EDGE_PAD) top = Math.max(TOP_SAFE, vh - h - EDGE_PAD);
      setPos((p) => (p && Math.abs(p.top - top) < 0.5 && Math.abs(p.left - left) < 0.5 ? p : { top, left }));
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(place) : null;
    if (ro) {
      if (barRef.current) ro.observe(barRef.current);
      const host = anchorRef.current?.parentElement;
      if (host) ro.observe(host);
    }
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      if (ro) ro.disconnect();
    };
  }, [block.x, block.y, block.w, block.h, block.type, Boolean(block.binding)]);

  const bar = (
    <div
      ref={barRef}
      className="block-context-menu"
      style={{
        position: 'fixed',
        top: pos ? pos.top : 0,
        left: pos ? pos.left : 0,
        visibility: pos ? 'visible' : 'hidden',
        zIndex: 1300,
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '4px',
        maxWidth: 'calc(100vw - 16px)',
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--r)',
        boxShadow: 'var(--shadow-md)',
        padding: '3px 6px',
        whiteSpace: 'nowrap',
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-3)', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
        <RefreshCw size={11} /> Transformer :
      </span>
      <select
        className="input"
        aria-label="Changer le type de bloc"
        value={block.type}
        onChange={(e) => onChangeType(e.target.value as BlockType)}
        style={{ height: '24px', fontSize: '11px', fontWeight: 600, padding: '0 6px' }}
      >
        {availableItems.map((bt) => (
          <option key={bt.type} value={bt.type} disabled={Boolean(disabledTypes?.[bt.type])}>
            {bt.label}{disabledTypes?.[bt.type] ? ' (coller sous le Hero)' : ''}
          </option>
        ))}
      </select>

      <button
        ref={replaceBtnRef}
        type="button"
        className="btn btn-ghost btn-xs btn-icon"
        onClick={() => setIsReplacePaletteOpen((v) => !v)}
        title="Remplacer via la palette de blocs"
      >
        <RefreshCw size={12} />
      </button>

      {isReplacePaletteOpen && (
        <EmptyCellMenu
          x={block.x}
          y={block.y}
          anchorEl={replaceBtnRef.current}
          mode={mode}
          customItems={customItems}
          disabledTypes={disabledTypes}
          title="Remplacer le type de bloc"
          onSelectType={(t) => {
            onChangeType(t);
            setIsReplacePaletteOpen(false);
          }}
          onClose={() => setIsReplacePaletteOpen(false)}
        />
      )}

      {onOpenInspector && (
        <>
          <button
            type="button"
            className="btn btn-ghost btn-xs btn-icon"
            onClick={() => onOpenInspector('content')}
            title="Modifier le contenu dans l’inspecteur"
          >
            <Edit3 size={13} />
          </button>
          <button
            type="button"
            className={`btn btn-xs ${block.styleOverride && block.styleOverride.styleMode !== 'inherit' ? 'btn-primary' : 'btn-ghost btn-icon'}`}
            onClick={() => onOpenInspector('style')}
            title="Style, bordure et transparence du bloc"
            style={{ height: '24px', padding: '0 5px', fontSize: '11px' }}
          >
            <Sliders size={12} />
          </button>
        </>
      )}

      <span style={{ color: 'var(--border)', margin: '0 2px' }}>|</span>

      {onOpenBinding && (
        <button
          type="button"
          className={`btn btn-xs ${block.binding ? 'btn-primary' : 'btn-ghost btn-icon'}`}
          onClick={onOpenBinding}
          title={block.binding ? `Liaison active : ${block.binding.action || 'focus'}` : 'Associer à un élément de carte'}
          style={{ height: '24px', padding: block.binding ? '0 6px' : '0 4px', fontSize: '11px' }}
        >
          <Link2 size={13} />
          {block.binding && <span>Lié</span>}
        </button>
      )}

      <button type="button" className="btn btn-ghost btn-xs btn-icon" onClick={(e) => (e.shiftKey ? onShrink('left') : onExpand('left'))} title="Agrandir vers la gauche (Shift+clic : réduire)">
        <ArrowLeft size={13} />
      </button>
      <button type="button" className="btn btn-ghost btn-xs btn-icon" onClick={(e) => (e.shiftKey ? onShrink('right') : onExpand('right'))} title="Agrandir vers la droite (Shift+clic : réduire)">
        <ArrowRight size={13} />
      </button>
      <button type="button" className="btn btn-ghost btn-xs btn-icon" onClick={(e) => (e.shiftKey ? onShrink('up') : onExpand('up'))} title="Agrandir vers le haut (Shift+clic : réduire)">
        <ArrowUp size={13} />
      </button>
      <button type="button" className="btn btn-ghost btn-xs btn-icon" onClick={(e) => (e.shiftKey ? onShrink('down') : onExpand('down'))} title="Agrandir vers le bas (Shift+clic : réduire)">
        <ArrowDown size={13} />
      </button>
      {(block.w > 1 || block.h > 1) && (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '1px', background: 'rgba(239, 68, 68, 0.22)', border: '1px solid rgba(248, 113, 113, 0.6)', borderRadius: '6px', padding: '0 3px' }}>
          <span style={{ fontSize: '10px', fontWeight: 700, color: '#fecaca', padding: '0 2px' }}>−</span>
          <button type="button" className="btn btn-ghost btn-xs btn-icon" disabled={block.w <= 1} onClick={() => onShrink('left')} title="Réduire côté droit (vers la gauche)" style={{ color: block.w > 1 ? '#fca5a5' : undefined }}><ArrowLeft size={12} /></button>
          <button type="button" className="btn btn-ghost btn-xs btn-icon" disabled={block.w <= 1} onClick={() => onShrink('right')} title="Réduire côté gauche (vers la droite)" style={{ color: block.w > 1 ? '#fca5a5' : undefined }}><ArrowRight size={12} /></button>
          <button type="button" className="btn btn-ghost btn-xs btn-icon" disabled={block.h <= 1} onClick={() => onShrink('up')} title="Réduire par le bas (remonter)" style={{ color: block.h > 1 ? '#fca5a5' : undefined }}><ArrowUp size={12} /></button>
          <button type="button" className="btn btn-ghost btn-xs btn-icon" disabled={block.h <= 1} onClick={() => onShrink('down')} title="Réduire par le haut (descendre)" style={{ color: block.h > 1 ? '#fca5a5' : undefined }}><ArrowDown size={12} /></button>
        </span>
      )}
      {onReset && (
        <button type="button" className="btn btn-ghost btn-xs" onClick={onReset} title="Remise à zéro de la case (taille 1x1, style par défaut et contenu vierge)" style={{ height: '24px', padding: '0 5px', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '3px' }}>
          <RotateCcw size={12} /> <span>RÀZ</span>
        </button>
      )}

      <span style={{ color: 'var(--border)', margin: '0 2px' }}>|</span>

      <button type="button" className="btn btn-ghost btn-xs btn-icon" onClick={onDuplicate} title="Dupliquer le bloc">
        <Copy size={13} />
      </button>
      <button type="button" className="btn btn-ghost btn-xs" onClick={onDelete} title="Vider la case (supprimer le bloc et restaurer la cellule vide)" style={{ color: 'var(--danger)', height: '24px', padding: '0 6px', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '3px' }}>
        <Trash2 size={12} /> <span>Vider</span>
      </button>

      <span style={{ fontSize: '10px', color: 'var(--text-3)', marginLeft: '4px' }}>
        {block.w}×{block.h}
      </span>
    </div>
  );

  return (
    <>
      <span ref={anchorRef} aria-hidden="true" style={{ display: 'none' }} />
      {typeof document === 'undefined' ? bar : createPortal(bar, document.body)}
    </>
  );
};

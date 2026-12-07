/**
 * StoryMap — Barre de gestion des pages (navigation, titre, ordre, duplication, suppression)
 */

import React, { useState } from 'react';
import type { Page } from '../../types/project';
import { ChevronLeft, ChevronRight, Plus, Trash2, Copy, ArrowLeft, ArrowRight, ArrowUp, ArrowDown, ListOrdered } from 'lucide-react';

interface PageManagerBarProps {
  pages: Page[];
  currentIndex: number;
  onSelect: (index: number) => void;
  onRename: (index: number, title: string) => void;
  onAdd: () => void;
  onDuplicate: (index: number) => void;
  onDelete: (index: number) => void;
  onMove: (fromIdx: number, toIdx: number) => void;
}

export const PageManagerBar: React.FC<PageManagerBarProps> = ({
  pages, currentIndex, onSelect, onRename, onAdd, onDuplicate, onDelete, onMove,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const current = pages[currentIndex] || pages[0];

  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', background: 'var(--surface-3)', borderRadius: 'var(--r)', padding: '2px 4px' }}>
        <button type="button" className="btn btn-ghost btn-icon btn-xs" disabled={currentIndex <= 0} onClick={() => onSelect(currentIndex - 1)} title="Page précédente"><ChevronLeft size={15} /></button>
        <span style={{ fontSize: '12px', fontWeight: 600, padding: '0 5px', whiteSpace: 'nowrap' }}>Page {currentIndex + 1}/{pages.length}</span>
        <input
          type="text" aria-label="Titre de la page" value={current?.title || ''} placeholder={`Page ${currentIndex + 1}`}
          onChange={(e) => onRename(currentIndex, e.target.value)}
          style={{ width: '88px', fontSize: '11px', background: 'transparent', border: 'none', borderBottom: '1px dashed var(--border)', outline: 'none', color: 'inherit', padding: '1px 4px' }}
          title="Titre de la page (sommaire & menu Page 0)"
        />
        <button type="button" className="btn btn-ghost btn-icon btn-xs" disabled={currentIndex >= pages.length - 1} onClick={() => onSelect(currentIndex + 1)} title="Page suivante"><ChevronRight size={15} /></button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', background: 'var(--surface-3)', borderRadius: 'var(--r)', padding: '2px 3px', gap: '1px' }}>
        <button type="button" className="btn btn-ghost btn-icon btn-xs" disabled={currentIndex <= 0} onClick={() => onMove(currentIndex, currentIndex - 1)} title="Déplacer la page avant"><ArrowLeft size={13} /></button>
        <button type="button" className="btn btn-ghost btn-icon btn-xs" disabled={currentIndex >= pages.length - 1} onClick={() => onMove(currentIndex, currentIndex + 1)} title="Déplacer la page après"><ArrowRight size={13} /></button>
        <button type="button" className="btn btn-ghost btn-icon btn-xs" onClick={() => onDuplicate(currentIndex)} title="Dupliquer cette page"><Copy size={13} /></button>
        <button type="button" className="btn btn-ghost btn-icon btn-xs" onClick={onAdd} title="Ajouter une nouvelle page"><Plus size={14} /></button>
        <button type="button" className="btn btn-ghost btn-icon btn-xs btn-danger" disabled={pages.length <= 1} onClick={() => onDelete(currentIndex)} title="Supprimer cette page"><Trash2 size={13} /></button>
        <button type="button" className={`btn btn-xs btn-icon ${menuOpen ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setMenuOpen((v) => !v)} title="Organiser toutes les pages"><ListOrdered size={13} /></button>
      </div>

      {menuOpen && (
        <div
          style={{ position: 'absolute', top: '38px', left: 0, zIndex: 250, width: '280px', maxHeight: '340px', overflowY: 'auto', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '10px', boxShadow: 'var(--shadow-lg)', padding: '8px', display: 'flex', flexDirection: 'column', gap: '4px' }}
          onClick={(e) => e.stopPropagation()}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '2px 4px 6px', borderBottom: '1px solid var(--border)', fontSize: '11.5px', fontWeight: 700 }}>
            <span>Ordre des pages ({pages.length})</span>
            <button type="button" className="btn btn-ghost btn-xs" onClick={() => { onAdd(); }}>+ Page</button>
          </div>
          {pages.map((p, i) => (
            <div
              key={p.id || i}
              style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '4px 6px', borderRadius: '6px', background: i === currentIndex ? 'var(--accent-soft, rgba(11,127,176,0.14))' : 'transparent', border: i === currentIndex ? '1px solid var(--accent)' : '1px solid transparent' }}
            >
              <button type="button" onClick={() => { onSelect(i); setMenuOpen(false); }} style={{ flex: 1, textAlign: 'left', background: 'none', border: 'none', color: 'inherit', fontSize: '12px', fontWeight: i === currentIndex ? 700 : 500, cursor: 'pointer', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', padding: 0 }}>
                {i + 1}. {p.title?.trim() || `Page ${i + 1}`}
              </button>
              <button type="button" className="btn btn-ghost btn-icon btn-xs" disabled={i === 0} onClick={() => onMove(i, i - 1)} title="Monter"><ArrowUp size={12} /></button>
              <button type="button" className="btn btn-ghost btn-icon btn-xs" disabled={i === pages.length - 1} onClick={() => onMove(i, i + 1)} title="Descendre"><ArrowDown size={12} /></button>
              <button type="button" className="btn btn-ghost btn-icon btn-xs" onClick={() => onDuplicate(i)} title="Dupliquer"><Copy size={12} /></button>
              <button type="button" className="btn btn-ghost btn-icon btn-xs btn-danger" disabled={pages.length <= 1} onClick={() => onDelete(i)} title="Supprimer"><Trash2 size={12} /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

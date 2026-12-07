/**
 * StoryMap — Barre d'outils WYSIWYG complète via Portail (H1/H2/H3, taille, styles, listes, couleurs, liens, alignement)
 */

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bold, Italic, Underline, Strikethrough, List, ListOrdered,
  AlignLeft, AlignCenter, AlignRight, AlignJustify, Link2, Eraser, Quote, Palette,
} from 'lucide-react';

export interface WysiwygToolbarProps {
  rect: { top: number; left: number };
  onExec: (cmd: string, value?: string) => void;
  onSaveSelection: () => void;
}

const PALETTE = ['#0f172a', '#334155', '#ffffff', '#0284c7', '#16a34a', '#d97706', '#dc2626', '#7c3aed', '#db2777', '#0d9488'];
const FONT_SIZES: Array<{ code: string; label: string }> = [
  { code: '2', label: '12px' }, { code: '3', label: '15px' }, { code: '4', label: '18px' },
  { code: '5', label: '22px' }, { code: '6', label: '28px' }, { code: '7', label: '36px' },
];

export const WysiwygToolbar: React.FC<WysiwygToolbarProps> = ({ rect, onExec, onSaveSelection }) => {
  const [showColors, setShowColors] = useState(false);

  if (typeof document === 'undefined') return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const top = Math.max(8, rect.top - 48);
  const left = Math.max(8, Math.min(vw - 560, rect.left));
  const keepSel = (e: React.MouseEvent) => e.preventDefault();

  const handleLink = (e: React.MouseEvent) => {
    e.preventDefault();
    onSaveSelection();
    const url = window.prompt('Adresse du lien (https://… ou mailto:…) :', 'https://');
    if (url && url.trim()) onExec('createLink', url.trim());
  };

  const sep = <span className="rt-sep" />;
  const selStyle: React.CSSProperties = {
    height: '26px', fontSize: '11px', fontWeight: 600, borderRadius: '6px',
    border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--text)', padding: '0 4px', cursor: 'pointer',
  };

  return createPortal(
    <div
      className="rt-toolbar show"
      role="toolbar"
      tabIndex={-1}
      aria-label="Mise en forme WYSIWYG"
      style={{ top: `${top}px`, left: `${left}px`, flexWrap: 'wrap', maxWidth: 'calc(100vw - 16px)', zIndex: 1400 }}
      onMouseDown={(e) => {
        if ((e.target as HTMLElement).tagName !== 'SELECT') e.preventDefault();
        e.stopPropagation();
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <select
        aria-label="Format de bloc"
        style={selStyle}
        defaultValue="p"
        onMouseDown={onSaveSelection}
        onChange={(e) => { onExec('formatBlock', e.target.value); e.target.value = 'p'; }}
      >
        <option value="p">Paragraphe</option>
        <option value="h1">Titre H1</option>
        <option value="h2">Titre H2</option>
        <option value="h3">Titre H3</option>
        <option value="blockquote">Citation</option>
      </select>

      <select
        aria-label="Taille du texte"
        style={{ ...selStyle, marginLeft: '3px' }}
        defaultValue=""
        onMouseDown={onSaveSelection}
        onChange={(e) => { if (e.target.value) onExec('fontSize', e.target.value); e.target.value = ''; }}
      >
        <option value="" disabled>Taille</option>
        {FONT_SIZES.map((s) => <option key={s.code} value={s.code}>{s.label}</option>)}
      </select>

      {sep}
      <button type="button" className="rt-btn" title="Gras (Ctrl+B)" onMouseDown={keepSel} onClick={() => onExec('bold')}><Bold size={14} /></button>
      <button type="button" className="rt-btn" title="Italique (Ctrl+I)" onMouseDown={keepSel} onClick={() => onExec('italic')}><Italic size={14} /></button>
      <button type="button" className="rt-btn" title="Souligné (Ctrl+U)" onMouseDown={keepSel} onClick={() => onExec('underline')}><Underline size={14} /></button>
      <button type="button" className="rt-btn" title="Barré" onMouseDown={keepSel} onClick={() => onExec('strikeThrough')}><Strikethrough size={14} /></button>

      {sep}
      <button type="button" className="rt-btn" title="Aligner à gauche" onMouseDown={keepSel} onClick={() => onExec('justifyLeft')}><AlignLeft size={14} /></button>
      <button type="button" className="rt-btn" title="Centrer" onMouseDown={keepSel} onClick={() => onExec('justifyCenter')}><AlignCenter size={14} /></button>
      <button type="button" className="rt-btn" title="Aligner à droite" onMouseDown={keepSel} onClick={() => onExec('justifyRight')}><AlignRight size={14} /></button>
      <button type="button" className="rt-btn" title="Justifier" onMouseDown={keepSel} onClick={() => onExec('justifyFull')}><AlignJustify size={14} /></button>

      {sep}
      <button type="button" className="rt-btn" title="Liste à puces" onMouseDown={keepSel} onClick={() => onExec('insertUnorderedList')}><List size={14} /></button>
      <button type="button" className="rt-btn" title="Liste numérotée" onMouseDown={keepSel} onClick={() => onExec('insertOrderedList')}><ListOrdered size={14} /></button>
      <button type="button" className="rt-btn" title="Citation" onMouseDown={keepSel} onClick={() => onExec('formatBlock', 'blockquote')}><Quote size={14} /></button>

      {sep}
      <div style={{ position: 'relative' }}>
        <button type="button" className={`rt-btn ${showColors ? 'on' : ''}`} title="Couleur du texte" onMouseDown={keepSel} onClick={() => setShowColors((v) => !v)}>
          <Palette size={14} />
        </button>
        {showColors && (
          <div className="rt-toolbar show rt-color-menu" style={{ position: 'absolute', top: '34px', right: 0, left: 'auto' }}>
            <div className="rt-colors">
              {PALETTE.map((c) => (
                <button key={c} type="button" style={{ background: c }} title={c} onMouseDown={keepSel} onClick={() => { onExec('foreColor', c); setShowColors(false); }} />
              ))}
              <button type="button" className="rt-color-reset" onMouseDown={keepSel} onClick={() => { onExec('removeFormat'); setShowColors(false); }}>
                Réinitialiser
              </button>
            </div>
          </div>
        )}
      </div>

      <button type="button" className="rt-btn" title="Lien hypertexte" onMouseDown={handleLink}><Link2 size={14} /></button>
      <button type="button" className="rt-btn" title="Effacer le style" onMouseDown={keepSel} onClick={() => onExec('removeFormat')}><Eraser size={14} /></button>
    </div>,
    document.body
  );
};

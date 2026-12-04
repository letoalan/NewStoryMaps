/**
 * StoryMap — Champ d'édition WYSIWYG natif assaini (utilisé dans tous les blocs textuels)
 */

import React, { useRef, useState, useEffect, useCallback } from 'react';
import { sanitizeHTML } from '../../core/sanitize';
import { WysiwygToolbar } from './WysiwygToolbar';

interface WysiwygTextProps {
  value: string;
  onChange: (html: string) => void;
  isEditable?: boolean;
  placeholder?: string;
  singleLine?: boolean;
  style?: React.CSSProperties;
  className?: string;
  tagName?: 'div' | 'span' | 'p' | 'h1' | 'h2';
}

function normalizeToHtml(raw: string): string {
  if (!raw) return '';
  if (/<[a-z][\s\S]*>/i.test(raw)) return sanitizeHTML(raw);
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br>');
}

export const WysiwygText: React.FC<WysiwygTextProps> = ({
  value,
  onChange,
  isEditable = true,
  placeholder = 'Saisissez votre texte…',
  singleLine = false,
  style,
  className,
  tagName = 'div',
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const [focused, setFocused] = useState(false);
  const [toolbarRect, setToolbarRect] = useState<{ top: number; left: number } | null>(null);

  const htmlValue = normalizeToHtml(value);

  useEffect(() => {
    const el = ref.current;
    if (!el || focused) return;
    if (el.innerHTML !== htmlValue) {
      el.innerHTML = htmlValue;
    }
  }, [htmlValue, focused]);

  const updateAnchor = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setToolbarRect({ top: r.top, left: r.left });
  }, []);

  const saveSelection = useCallback(() => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && ref.current?.contains(sel.anchorNode)) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    }
  }, []);

  const restoreSelection = useCallback(() => {
    const sel = window.getSelection();
    if (savedRangeRef.current && sel) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    } else if (ref.current) {
      ref.current.focus();
    }
  }, []);

  const emitChange = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const raw = el.innerHTML;
    const isEmpty = el.textContent?.trim() === '' && !/<img|<ul|<ol/i.test(raw);
    onChange(isEmpty ? '' : sanitizeHTML(raw));
  }, [onChange]);

  const handleExec = useCallback((cmd: string, val?: string) => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    restoreSelection();
    try {
      if (cmd === 'formatBlock' && val) {
        document.execCommand('formatBlock', false, `<${val.replace(/[<>]/g, '')}>`);
      } else {
        document.execCommand(cmd, false, val);
      }
    } catch {
      // Ignorer si navigateur sans execCommand
    }
    saveSelection();
    emitChange();
  }, [emitChange, restoreSelection, saveSelection]);

  if (!isEditable) {
    const Tag = tagName as any;
    return (
      <Tag
        className={`wysiwyg-view ${className || ''}`.trim()}
        style={{ margin: 0, wordBreak: 'break-word', ...style }}
        dangerouslySetInnerHTML={{ __html: htmlValue }}
      />
    );
  }

  const isBlank = !value || value.replace(/<[^>]+>/g, '').trim() === '';

  return (
    <div style={{ position: 'relative', width: '100%', height: singleLine ? 'auto' : '100%', minHeight: singleLine ? '1.3em' : '24px' }}>
      {isBlank && !focused && (
        <span
          style={{
            position: 'absolute', inset: 0, pointerEvents: 'none', opacity: 0.45,
            fontSize: style?.fontSize || 'inherit', fontWeight: style?.fontWeight || 'inherit',
            fontFamily: style?.fontFamily || 'inherit', color: style?.color || 'inherit',
            display: 'flex', alignItems: singleLine ? 'center' : 'flex-start', padding: style?.padding || '2px 4px',
          }}
        >
          {placeholder}
        </span>
      )}
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        className={`wysiwyg-editor ${className || ''}`.trim()}
        style={{
          outline: 'none', width: '100%', height: singleLine ? 'auto' : '100%', minHeight: singleLine ? '1.3em' : '24px',
          cursor: 'text', wordBreak: 'break-word', borderRadius: '4px',
          boxShadow: focused ? 'inset 0 0 0 1px rgba(56, 189, 248, 0.55)' : 'none',
          padding: '2px 4px', boxSizing: 'border-box',
          ...style,
        }}
        onClick={(e) => e.stopPropagation()}
        onFocus={() => { setFocused(true); updateAnchor(); }}
        onBlur={(e) => {
          const next = e.relatedTarget as HTMLElement | null;
          if (next && next.closest?.('.rt-toolbar')) return;
          setFocused(false);
          emitChange();
        }}
        onInput={() => { saveSelection(); emitChange(); }}
        onKeyUp={saveSelection}
        onMouseUp={saveSelection}
        onKeyDown={(e) => {
          if (singleLine && e.key === 'Enter') {
            e.preventDefault();
            (e.currentTarget as HTMLElement).blur();
          }
        }}
      />
      {focused && toolbarRect && (
        <WysiwygToolbar rect={toolbarRect} onExec={handleExec} onSaveSelection={saveSelection} />
      )}
    </div>
  );
};

/**
 * StoryMap — Bloc Tableau de données (Mode 2 / Mode 3)
 */

import React from 'react';
import { Block } from '../../../types/project';
import { ResolvedVisualStyle } from '../../../types/theme';
import { isDarkColor } from '../../../core/themeResolver';
import { WysiwygText } from '../WysiwygText';
import { Plus, Trash2 } from 'lucide-react';

interface TableBlockProps {
  block: Block;
  onChange: (patch: Record<string, unknown>) => void;
  isEditable?: boolean;
  visualStyle?: ResolvedVisualStyle;
}

export const TableBlock: React.FC<TableBlockProps> = ({ block, onChange, isEditable = true, visualStyle }) => {
  const headers = (block.data.headers as string[]) || ['Indicateur', 'Valeur'];
  const rows = (block.data.rows as string[][]) || [['Donnée 1', '100']];
  const isDark = isDarkColor(visualStyle?.surfaceBackground || visualStyle?.pageBackground);
  const borderCol = visualStyle?.borderColor || (isDark ? 'rgba(255,255,255,0.16)' : '#cbd5e1');
  const thBg = isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.06)';

  const updateHeader = (colIdx: number, val: string) => {
    const updated = [...headers];
    updated[colIdx] = val;
    onChange({ headers: updated });
  };

  const updateCell = (rowIdx: number, colIdx: number, val: string) => {
    const updatedRows = rows.map((r, ri) => (ri === rowIdx ? r.map((c, ci) => (ci === colIdx ? val : c)) : r));
    onChange({ rows: updatedRows });
  };

  const addRow = () => {
    const emptyRow = headers.map(() => '');
    onChange({ rows: [...rows, emptyRow] });
  };

  const removeRow = (rowIdx: number) => {
    if (rows.length <= 1) return;
    onChange({ rows: rows.filter((_, i) => i !== rowIdx) });
  };

  const addColumn = () => {
    const newHeaders = [...headers, `Col ${headers.length + 1}`];
    const newRows = rows.map((r) => [...r, '']);
    onChange({ headers: newHeaders, rows: newRows });
  };

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', padding: '8px' }}>
      <div style={{ flex: 1, overflow: 'auto', border: `1px solid ${borderCol}`, borderRadius: visualStyle?.radiusCss ?? 'var(--r)' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
          <thead>
            <tr style={{ background: thBg, borderBottom: `1px solid ${borderCol}` }}>
              {headers.map((h, ci) => (
                <th key={ci} style={{ padding: '6px 8px', textAlign: 'left', fontWeight: 600 }}>
                  <WysiwygText
                    value={h}
                    onChange={(val) => updateHeader(ci, val)}
                    isEditable={isEditable}
                    singleLine
                    placeholder="En-tête…"
                    tagName="span"
                    style={{ fontSize: '11px', fontWeight: 600, color: visualStyle?.textColor || 'inherit' }}
                  />
                </th>
              ))}
              {isEditable && <th style={{ width: '28px' }} />}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, ri) => (
              <tr key={ri} style={{ borderBottom: `1px solid ${borderCol}` }}>
                {row.map((cell, ci) => (
                  <td key={ci} style={{ padding: '4px 6px' }}>
                    <WysiwygText
                      value={cell}
                      onChange={(val) => updateCell(ri, ci, val)}
                      isEditable={isEditable}
                      singleLine
                      placeholder="Valeur…"
                      tagName="span"
                      style={{ fontSize: '11px', color: visualStyle?.textColor || 'inherit' }}
                    />
                  </td>
                ))}
                {isEditable && (
                  <td style={{ textAlign: 'center' }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs btn-icon"
                      onClick={() => removeRow(ri)}
                      title="Supprimer la ligne"
                    >
                      <Trash2 size={12} color="var(--danger)" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isEditable && (
        <div style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
          <button type="button" className="btn btn-ghost btn-xs" onClick={addRow}>
            <Plus size={12} /> Ajouter ligne
          </button>
          <button type="button" className="btn btn-ghost btn-xs" onClick={addColumn}>
            <Plus size={12} /> Ajouter colonne
          </button>
        </div>
      )}
    </div>
  );
};


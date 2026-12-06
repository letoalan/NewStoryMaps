/**
 * StoryMap — Contrôles compacts de format PDF (Taille, Orientation, Marge, Perso mm) dans l'en-tête Brochure
 */

import React from 'react';
import type { PdfPageConfig, PdfPagePreset } from '../../types/grid';
import { PDF_PAGE_PRESETS } from '../../core/pdfPageFormats';

interface BrochureFormatBarProps {
  pdfConfig: PdfPageConfig;
  onChange: (next: PdfPageConfig) => void;
}

export const BrochureFormatBar: React.FC<BrochureFormatBarProps> = ({ pdfConfig, onChange }) => {
  const patch = (p: Partial<PdfPageConfig>) => onChange({ ...pdfConfig, ...p });
  const selStyle: React.CSSProperties = { height: '30px', fontSize: '12px', padding: '0 6px' };

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
      <select className="input" aria-label="Taille PDF" value={pdfConfig.preset} onChange={(e) => patch({ preset: e.target.value as PdfPagePreset })} style={selStyle} title="Taille PDF de la brochure">
        {Object.entries(PDF_PAGE_PRESETS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        <option value="custom">Personnalisé (mm)</option>
      </select>
      <select className="input" aria-label="Orientation PDF" value={pdfConfig.orientation} onChange={(e) => patch({ orientation: e.target.value as 'portrait' | 'landscape' })} style={selStyle} title="Orientation de la brochure">
        <option value="portrait">Portrait</option>
        <option value="landscape">Paysage</option>
      </select>
      <input
        type="number" min={5} max={35} className="input" aria-label="Marge en mm"
        value={pdfConfig.marginMm ?? 15} onChange={(e) => patch({ marginMm: Number(e.target.value) })}
        style={{ ...selStyle, width: '52px' }} title="Marge d'impression (mm)"
      />
      {pdfConfig.preset === 'custom' && (
        <>
          <input type="number" min={100} max={600} className="input" aria-label="Largeur mm" value={pdfConfig.customWidthMm ?? 210} onChange={(e) => patch({ customWidthMm: Number(e.target.value) })} style={{ ...selStyle, width: '58px' }} title="Largeur personnalisée (mm)" />
          <input type="number" min={100} max={600} className="input" aria-label="Hauteur mm" value={pdfConfig.customHeightMm ?? 297} onChange={(e) => patch({ customHeightMm: Number(e.target.value) })} style={{ ...selStyle, width: '58px' }} title="Hauteur personnalisée (mm)" />
        </>
      )}
    </div>
  );
};

/**
 * StoryMap — Panneau de paramétrage des dimensions PDF (A4, A5, A3, Letter, Carré, Personnalisé)
 */

import React from 'react';
import type { PdfPageConfig, PdfPagePreset } from '../../types/grid';
import { PDF_PAGE_PRESETS, resolveBrochureDimensions } from '../../core/pdfPageFormats';

interface BrochurePdfSizePanelProps {
  pdfConfig: PdfPageConfig;
  onChange: (next: PdfPageConfig) => void;
}

export const BrochurePdfSizePanel: React.FC<BrochurePdfSizePanelProps> = ({ pdfConfig, onChange }) => {
  const dims = resolveBrochureDimensions(pdfConfig);
  const patch = (p: Partial<PdfPageConfig>) => onChange({ ...pdfConfig, ...p });

  return (
    <div style={{ padding: '10px 12px', background: 'var(--surface-2)', borderRadius: 'var(--r)', border: '1px solid var(--border)', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', alignItems: 'end' }}>
      <div>
        <label style={{ fontSize: '11px', fontWeight: 600, display: 'block', marginBottom: '3px' }}>Taille PDF</label>
        <select className="input input-sm" style={{ width: '100%' }} value={pdfConfig.preset} onChange={(e) => patch({ preset: e.target.value as PdfPagePreset })}>
          {Object.entries(PDF_PAGE_PRESETS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          <option value="custom">Personnalisé (mm)</option>
        </select>
      </div>
      <div>
        <label style={{ fontSize: '11px', fontWeight: 600, display: 'block', marginBottom: '3px' }}>Orientation</label>
        <select className="input input-sm" style={{ width: '100%' }} value={pdfConfig.orientation} onChange={(e) => patch({ orientation: e.target.value as any })}>
          <option value="portrait">Portrait</option><option value="landscape">Paysage</option>
        </select>
      </div>
      <div>
        <label style={{ fontSize: '11px', fontWeight: 600, display: 'block', marginBottom: '3px' }}>Marge ({dims.marginMm} mm)</label>
        <input type="number" min={5} max={35} className="input input-sm" style={{ width: '100%' }} value={pdfConfig.marginMm ?? 15} onChange={(e) => patch({ marginMm: Number(e.target.value) })} />
      </div>
      <div style={{ fontSize: '11px', color: 'var(--text-2)', textAlign: 'right' }}>{dims.physicalWidthMm} × {dims.physicalHeightMm} mm</div>
      {pdfConfig.preset === 'custom' && (
        <>
          <div><label style={{ fontSize: '10.5px' }}>Largeur (mm)</label><input type="number" min={100} max={600} className="input input-sm" style={{ width: '100%' }} value={pdfConfig.customWidthMm ?? 210} onChange={(e) => patch({ customWidthMm: Number(e.target.value) })} /></div>
          <div><label style={{ fontSize: '10.5px' }}>Hauteur (mm)</label><input type="number" min={100} max={600} className="input input-sm" style={{ width: '100%' }} value={pdfConfig.customHeightMm ?? 297} onChange={(e) => patch({ customHeightMm: Number(e.target.value) })} /></div>
        </>
      )}
    </div>
  );
};

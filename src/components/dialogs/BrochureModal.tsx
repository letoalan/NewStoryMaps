/**
 * StoryMap — Module d'amélioration & finalisation spécialisé Brochure PDF (Mode 3)
 */

import React, { useMemo, useState } from 'react';
import { useStory } from '../../context/StoryContext';
import { convertRichDocumentToBrochure, BrochureConversionReport } from '../../core/brochure';
import { runBrochurePdfAudit, applyBrochurePdfImprovements } from '../../core/brochureFinalizer';
import { BrochurePdfSizePanel } from './BrochurePdfSizePanel';
import { buildBrochurePdfStoryPatch } from '../../core/pdfPageFormats';
import type { PdfPageConfig } from '../../types/grid';
import { generateBrochurePrintHTML } from '../../core/publishBrochure';
import { exportStoryToBrochureHTML } from '../../core/io';
import { db } from '../../core/db';
import { X, Printer, Download, Copy, CheckCircle2, AlertTriangle, Info, Wand2, Sparkles } from 'lucide-react';

interface BrochureModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const BrochureModal: React.FC<BrochureModalProps> = ({ isOpen, onClose }) => {
  const { story, setStory, updateStory } = useStory();
  const [conversionReport, setConversionReport] = useState<BrochureConversionReport | null>(null);
  const [actionsDone, setActionsDone] = useState<string[]>([]);
  const [busy, setBusy] = useState<'convert' | 'fix' | null>(null);

  const audit = useMemo(() => (story ? runBrochurePdfAudit(story) : null), [story]);
  if (!isOpen || !story || !audit) return null;

  const { preflight } = audit;
  const pdfCfg: PdfPageConfig = story.pdfPageConfig || { preset: 'a4', orientation: story.format === 'a4-landscape' ? 'landscape' : 'portrait', marginMm: 15 };
  const handlePdfCfg = (next: PdfPageConfig) => updateStory(buildBrochurePdfStoryPatch(story.pages, next));

  const handleImprovePdf = async () => {
    setBusy('fix');
    try {
      const res = await applyBrochurePdfImprovements(story, { highResPrintCompress: true });
      updateStory({
        format: res.story.format,
        themeTokens: res.story.themeTokens,
        hero: res.story.hero,
        pages: res.story.pages,
      });
      setActionsDone(res.appliedActions.length > 0 ? res.appliedActions : ['Brochure déjà conforme aux critères d’impression PDF.']);
    } finally {
      setBusy(null);
    }
  };

  const handleConvertMode2To3 = async () => {
    setBusy('convert');
    try {
      const { brochure, report } = convertRichDocumentToBrochure(story);
      await db.saveStory(brochure);
      setConversionReport(report);
      setStory(brochure);
    } finally {
      setBusy(null);
    }
  };

  const handleOpenPrintWindow = () => {
    const html = generateBrochurePrintHTML(story);
    const win = window.open('', '_blank');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
    } else {
      exportStoryToBrochureHTML(story);
    }
  };

  const scoreColor = audit.score >= 85 ? '#16a34a' : audit.score >= 60 ? '#d97706' : '#dc2626';

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.72)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }} onClick={onClose}>
      <div style={{ width: '100%', maxWidth: '680px', background: 'var(--surface)', borderRadius: 'var(--r-lg)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-lg)', overflow: 'hidden' }} onClick={(e) => e.stopPropagation()}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Printer size={18} color="#b45309" />
            <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>Amélioration & Finalisation Brochure PDF</h2>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose}><X size={18} /></button>
        </div>

        <div style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '75vh', overflowY: 'auto' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
            <div style={{ padding: '10px', background: 'var(--surface-2)', borderRadius: 'var(--r)', textAlign: 'center' }}>
              <div style={{ fontSize: '20px', fontWeight: 800, color: scoreColor }}>{audit.score}%</div>
              <div style={{ fontSize: '11px', color: 'var(--text-3)' }}>Score PDF</div>
            </div>
            <div style={{ padding: '10px', background: 'var(--surface-2)', borderRadius: 'var(--r)', textAlign: 'center' }}>
              <div style={{ fontSize: '18px', fontWeight: 700 }}>{preflight.pageCount} / {preflight.mapCount}</div>
              <div style={{ fontSize: '11px', color: 'var(--text-3)' }}>Pages / Cartes</div>
            </div>
            <div style={{ padding: '10px', background: 'var(--surface-2)', borderRadius: 'var(--r)', textAlign: 'center' }}>
              <div style={{ fontSize: '15px', fontWeight: 700 }}>{audit.minMarginMm} mm</div>
              <div style={{ fontSize: '11px', color: 'var(--text-3)' }}>Marge / {audit.contrastRatio}:1</div>
            </div>
            <div style={{ padding: '10px', background: 'var(--surface-2)', borderRadius: 'var(--r)', textAlign: 'center' }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: preflight.attributionsPresent ? 'var(--success)' : '#d97706' }}>
                {preflight.attributionsPresent ? 'Conformes' : 'À compléter'}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-3)' }}>Attributions</div>
            </div>
          </div>

          <BrochurePdfSizePanel pdfConfig={pdfCfg} onChange={handlePdfCfg} />
          <div style={{ padding: '12px', background: 'var(--surface-2)', borderRadius: 'var(--r)', border: '1px solid var(--border)' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              {preflight.ready ? <CheckCircle2 size={15} color="var(--success)" /> : <AlertTriangle size={15} color="var(--danger)" />}
              <span>Contrôle prévol PDF : {preflight.ready ? 'Prêt pour impression' : 'Corrections requises'}</span>
            </div>
            {audit.findings.length === 0 ? (
              <div style={{ fontSize: '12px', color: 'var(--text-2)' }}>Aucune anomalie détectée. Marges, contraste, DPI, flux de texte et crédits sont prêts pour le PDF.</div>
            ) : (
              <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {audit.findings.map((f, idx) => (
                  <li key={idx} style={{ color: f.severity === 'error' ? 'var(--danger)' : f.severity === 'warning' ? '#d97706' : 'var(--text-2)' }}>
                    <strong>[{f.category.toUpperCase()}]</strong> {f.message}
                    {f.autoFixable && <span style={{ marginLeft: '6px', fontSize: '10px', padding: '1px 5px', borderRadius: '4px', background: 'rgba(180,83,9,0.14)', color: '#b45309', fontWeight: 600 }}>Auto</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {actionsDone.length > 0 && (
            <div style={{ padding: '10px 12px', borderRadius: 'var(--r)', background: 'rgba(22, 163, 74, 0.1)', border: '1px solid rgba(22, 163, 74, 0.35)', fontSize: '12px', color: '#15803d' }}>
              {actionsDone.map((a, i) => <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><Sparkles size={13} /> <span>{a}</span></div>)}
            </div>
          )}

          {story.mode === 'rich-document' && (
            <div style={{ padding: '12px', background: 'rgba(11, 127, 176, 0.08)', border: '1px solid var(--accent)', borderRadius: 'var(--r)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
              <div style={{ fontSize: '12px' }}>
                <strong>Conversion Page Web → Brochure</strong>
                <div style={{ color: 'var(--text-2)', marginTop: '2px' }}>Crée une copie Brochure dédiée en convertissant les galeries en planches et retirant les contrôles web.</div>
              </div>
              <button type="button" className="btn btn-primary btn-sm" disabled={busy !== null} onClick={handleConvertMode2To3}>
                <Copy size={14} /> <span>Créer Brochure</span>
              </button>
            </div>
          )}

          {conversionReport && (
            <div style={{ padding: '10px 12px', background: 'var(--surface-3)', borderRadius: 'var(--r)', fontSize: '12px' }}>
              <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                <Info size={14} color="var(--accent)" /> Copie Brochure créée ({conversionReport.targetFormat})
              </div>
              {conversionReport.notes.map((n, i) => <div key={i}>• {n}</div>)}
            </div>
          )}
        </div>

        <div style={{ padding: '12px 18px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', background: 'var(--surface-2)' }}>
          <button type="button" className="btn btn-ghost" onClick={handleImprovePdf} disabled={busy !== null} style={{ border: '1px solid #b45309', color: '#b45309' }}>
            <Wand2 size={14} /> <span>{busy === 'fix' ? 'Amélioration…' : 'Améliorer pour PDF (1 clic)'}</span>
          </button>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="btn btn-ghost" onClick={() => exportStoryToBrochureHTML(story)} title="Télécharge le fichier autonome rééditable">
              <Download size={14} /> <span>.brochure.html</span>
            </button>
            <button type="button" className="btn btn-primary" disabled={!preflight.ready || busy !== null} onClick={handleOpenPrintWindow} title="Génère la mise en page imprimable pour export PDF">
              <Printer size={14} /> <span>Imprimer / PDF</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

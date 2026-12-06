/**
 * StoryMap — Importateur de charte graphique avec moteur algorithmique (Claire / Sombre / Colorée)
 */

import React, { useState } from 'react';
import type { GraphicCharterDoc, CharterContextType } from '../../types/graphicCharter';
import { parseGraphicCharterJson, ESCALE_NATURE_CHARTER } from '../../core/graphicCharter';
import { detectCharterContext, bundleCharterVariants } from '../../core/charterContext';
import { deriveCharterVariantsAlgorithmically } from '../../core/charterAlgorithm';
import { cutoutCharterDocLogos } from '../../core/logoCutout';
import { CharterPreviewCard } from './CharterPreviewCard';
import { X, Upload, Download, Check, AlertCircle, Sparkles, Layers, FileCode, Wand2 } from 'lucide-react';

interface CharterImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (doc: GraphicCharterDoc) => void;
  initialCharter?: GraphicCharterDoc | null;
}

const CONTEXT_META: Record<CharterContextType, { label: string; icon: string }> = {
  light: { label: 'Claire (Impression & Clair)', icon: '☀️' },
  dark: { label: 'Sombre (Nocturne & Carto)', icon: '🌙' },
  colored: { label: 'Colorée (Accent & Vif)', icon: '🎨' },
};

function buildInitialVariants(initialCharter?: GraphicCharterDoc | null): Record<CharterContextType, GraphicCharterDoc> {
  const base = initialCharter || ESCALE_NATURE_CHARTER;
  return deriveCharterVariantsAlgorithmically(base, initialCharter?.variants);
}

export const CharterImportModal: React.FC<CharterImportModalProps> = (props) => {
  if (!props.isOpen) return null;
  return <CharterImportInner {...props} />;
};

const CharterImportInner: React.FC<CharterImportModalProps> = ({ onClose, onApply, initialCharter }) => {
  const [importMode, setImportMode] = useState<'single' | 'multi'>('multi');
  const [variants, setVariants] = useState<Record<CharterContextType, GraphicCharterDoc>>(() => buildInitialVariants(initialCharter));
  const [activeTab, setActiveTab] = useState<CharterContextType>(() => (initialCharter ? detectCharterContext(initialCharter) : 'light'));
  const [jsonText, setJsonText] = useState<string>(() => JSON.stringify(variants[activeTab], null, 2));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const currentDoc = variants[activeTab];
  const detectedCtx = detectCharterContext(currentDoc);

  const updateActiveJson = (text: string) => {
    setJsonText(text);
    const res = parseGraphicCharterJson(text);
    if (res.success) {
      setErrorMsg(null);
      if (importMode === 'single') {
        const derived = deriveCharterVariantsAlgorithmically(res.doc);
        setVariants(derived);
      } else {
        setVariants((prev) => ({ ...prev, [activeTab]: { ...res.doc, context: activeTab } }));
      }
    } else {
      setErrorMsg(res.error);
    }
  };

  const handleSelectTab = (tab: CharterContextType) => {
    setActiveTab(tab);
    setJsonText(JSON.stringify(variants[tab], null, 2));
    setErrorMsg(null);
  };

  const handleRegenerateAlgo = () => {
    const derived = deriveCharterVariantsAlgorithmically(variants[activeTab]);
    setVariants(derived);
    setJsonText(JSON.stringify(derived[activeTab], null, 2));
    setFeedback('Les 3 propositions (Claire, Sombre, Colorée) ont été recalculées algorithmiquement depuis cette charte.');
  };

  const handleFilesUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const uploadedOverrides: Partial<Record<CharterContextType, GraphicCharterDoc>> = {};
    const logs: string[] = [];
    let firstDoc: GraphicCharterDoc | null = null;
    let firstCtx: CharterContextType = activeTab;
    let completed = 0;

    files.slice(0, 3).forEach((file) => {
      const reader = new FileReader();
      reader.onload = async () => {
        const res = parseGraphicCharterJson(String(reader.result || ''));
        if (res.success) {
          const cutDoc = await cutoutCharterDocLogos(res.doc);
          const ctx = detectCharterContext(cutDoc);
          uploadedOverrides[ctx] = { ...cutDoc, context: ctx };
          if (!firstDoc) { firstDoc = cutDoc; firstCtx = ctx; }
          logs.push(`${file.name} → ${CONTEXT_META[ctx].label}`);
        }
        completed += 1;
        if (completed === files.slice(0, 3).length && firstDoc) {
          const next = deriveCharterVariantsAlgorithmically(firstDoc, uploadedOverrides);
          setVariants(next);
          setActiveTab(firstCtx);
          setImportMode(files.length > 1 ? 'multi' : 'single');
          setJsonText(JSON.stringify(next[firstCtx], null, 2));
          setErrorMsg(null);
          setFeedback(files.length === 1
            ? `Charte importée (${logs[0]}) + 2 autres variantes générées par l’algorithme.`
            : `Import multi-fichiers (${logs.join(' · ')}) complété.`);
        }
      };
      reader.readAsText(file);
    });
  };

  const handleApply = async () => {
    const cleanDoc = await cutoutCharterDocLogos(bundleCharterVariants(variants, activeTab));
    onApply(cleanDoc);
    onClose();
  };

  const handleDownload = () => {
    const exportData = bundleCharterVariants(variants, activeTab);
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'charte-pack-3-contextes.json';
    a.click(); URL.revokeObjectURL(url);
  };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1200, backgroundColor: 'rgba(0,0,0,0.5)', display: 'grid', placeItems: 'center', padding: '16px' }} onClick={onClose}>
      <div className="dialog-box" style={{ background: 'var(--surface)', borderRadius: 'var(--r-lg)', width: '100%', maxWidth: '800px', maxHeight: '92vh', border: '1px solid var(--border)', boxShadow: 'var(--shadow-lg)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }} onClick={(e) => e.stopPropagation()}>
        <div style={{ padding: '12px 18px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--surface-2)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileCode size={18} color="var(--accent)" />
            <h2 style={{ fontSize: '15px', fontWeight: 700, margin: 0 }}>Charte Graphique & 3 Propositions Algorithmiques</h2>
          </div>
          <button className="btn btn-ghost btn-icon" onClick={onClose}><X size={18} /></button>
        </div>

        <div style={{ padding: '14px 18px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'inline-flex', background: 'var(--surface-2)', padding: '2px', borderRadius: '6px', border: '1px solid var(--border)' }}>
              <button type="button" className={`btn btn-xs ${importMode === 'single' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setImportMode('single')}>1 Charte → 3 Auto</button>
              <button type="button" className={`btn btn-xs ${importMode === 'multi' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setImportMode('multi')}>Personnaliser par contexte</button>
            </div>
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
              <label className="btn btn-ghost btn-xs" style={{ cursor: 'pointer' }}>
                <Upload size={12} /> <span>Importer JSON (1 à 3)</span>
                <input type="file" multiple accept=".json,application/json" onChange={handleFilesUpload} style={{ display: 'none' }} />
              </label>
              <button type="button" className="btn btn-ghost btn-xs" onClick={handleRegenerateAlgo} title="Recalculer Claire, Sombre et Colorée depuis la variante active"><Wand2 size={12} /> Recalculer (Algo)</button>
              <button type="button" className="btn btn-ghost btn-xs" onClick={() => { const d = deriveCharterVariantsAlgorithmically(ESCALE_NATURE_CHARTER); setVariants(d); setJsonText(JSON.stringify(d[activeTab], null, 2)); setFeedback('Charte Escale & Nature et ses 3 variantes calculées.'); }}><Sparkles size={12} /> Démo</button>
              <button type="button" className="btn btn-ghost btn-xs" onClick={handleDownload}><Download size={12} /> Exporter</button>
            </div>
          </div>

          {feedback && <div style={{ fontSize: '11px', color: 'var(--accent)', background: 'var(--accent-soft)', padding: '5px 10px', borderRadius: '6px' }}>{feedback}</div>}

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px', fontSize: '11px', fontWeight: 600, color: 'var(--text-2)' }}>
              <Layers size={13} /> <span>3 univers adaptés de la charte active (WCAG &amp; logos contextuels) :</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
              {(['light', 'dark', 'colored'] as CharterContextType[]).map((ctx) => (
                <CharterPreviewCard
                  key={ctx} contextType={ctx} label={CONTEXT_META[ctx].label} icon={CONTEXT_META[ctx].icon}
                  doc={variants[ctx]} isActive={activeTab === ctx} onSelect={() => handleSelectTab(ctx)}
                  onFileUpload={(f) => { const r = new FileReader(); r.onload = () => { const res = parseGraphicCharterJson(String(r.result || '')); if (res.success) { setVariants((p) => ({ ...p, [ctx]: { ...res.doc, context: ctx } })); if (activeTab === ctx) setJsonText(String(r.result || '')); } }; r.readAsText(f); }}
                />
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '6px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <label style={{ fontWeight: 600 }}>Code JSON — {CONTEXT_META[activeTab].label} :</label>
              <span className="badge" style={{ fontSize: '10px' }}>Détection : {CONTEXT_META[detectedCtx].label}</span>
            </div>
            <textarea className="input" value={jsonText} onChange={(e) => updateActiveJson(e.target.value)} style={{ width: '100%', height: '160px', fontFamily: 'monospace', fontSize: '11px', lineHeight: '1.4' }} placeholder="Code JSON de la charte..." />
            {errorMsg && <div style={{ color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px' }}><AlertCircle size={13} /> <span>{errorMsg}</span></div>}
          </div>
        </div>

        <div style={{ padding: '10px 18px', borderTop: '1px solid var(--border)', background: 'var(--surface-2)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '11px', color: 'var(--text-3)' }}>Les 3 variantes restent synchronisées pour vos pages claires, sombres et colorées.</span>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="btn btn-ghost" onClick={onClose}>Annuler</button>
            <button type="button" className="btn btn-primary" onClick={handleApply} disabled={Boolean(errorMsg)}><Check size={14} /> <span>Appliquer ({CONTEXT_META[activeTab].label})</span></button>
          </div>
        </div>
      </div>
    </div>
  );
};

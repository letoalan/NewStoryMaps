/**
 * StoryMap — Module d'amélioration & finalisation spécialisé Page Web (Mode 2)
 */

import React, { useMemo, useState } from 'react';
import { useStory } from '../../context/StoryContext';
import { runWebAudit, applyWebImprovements } from '../../core/webFinalizer';
import { exportOptimizedStandaloneHTML, exportStoryToAfeZip } from '../../core/ioExportOptimized';
import { generateDocumentHTML } from '../../core/publishDocument';
import { WebNavSettingsPanel } from './WebNavSettingsPanel';
import { X, Globe, Sparkles, FileCode, FolderArchive, CheckCircle2, AlertTriangle, Wand2 } from 'lucide-react';

interface WebFinalizerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function fmtKb(bytes: number): string {
  return bytes >= 1_048_576 ? `${(bytes / 1_048_576).toFixed(2)} Mo` : `${Math.max(1, Math.round(bytes / 1024))} Ko`;
}

export const WebFinalizerModal: React.FC<WebFinalizerModalProps> = ({ isOpen, onClose }) => {
  const { story, updateStory } = useStory();
  const [busy, setBusy] = useState<'fix' | 'html' | 'afe' | null>(null);
  const [actionsDone, setActionsDone] = useState<string[]>([]);

  const audit = useMemo(() => (story ? runWebAudit(story) : null), [story]);
  if (!isOpen || !story || !audit) return null;

  const handleAutoImprove = async () => {
    setBusy('fix');
    try {
      const res = await applyWebImprovements(story, { compressImages: true, cleanBoilerplate: true });
      updateStory({
        title: res.story.title,
        subtitle: res.story.subtitle,
        format: res.story.format,
        pages: res.story.pages,
        hero: res.story.hero,
        brand: res.story.brand,
      });
      setActionsDone(res.appliedActions.length > 0 ? res.appliedActions : ['Page Web déjà optimisée selon les critères WCAG/AFE.']);
    } finally {
      setBusy(null);
    }
  };

  const handlePreviewFinal = () => {
    const w = window.open('', '_blank');
    if (!w) { setActionsDone(['Fenêtre d’aperçu bloquée : autorisez les fenêtres surgissantes pour ce site.']); return; }
    w.document.open(); w.document.write(generateDocumentHTML(story)); w.document.close();
  };

  const handleExportHtml = async () => {
    setBusy('html');
    try {
      const rep = await exportOptimizedStandaloneHTML(story, { compressImages: true, cleanBoilerplate: true });
      setActionsDone([`Page Web HTML exportée (${fmtKb(rep.optimizedBytes)}, -${rep.savedPercent}%, ${rep.dedupedAssets} média(s) dédupliqué(s)).`]);
    } finally {
      setBusy(null);
    }
  };

  const handleExportAfeZip = async () => {
    setBusy('afe');
    try {
      const res = await exportStoryToAfeZip(story, { compressImages: true, cleanBoilerplate: true, maxLinesPerFile: 195 });
      setActionsDone([`Site modulaire AFE généré : ${res.fileCount} fichiers (${res.assetCount} média(s) externalisés, ${res.chunkCount} chunk(s) <= 195 lignes).`]);
    } finally {
      setBusy(null);
    }
  };

  const scoreColor = audit.score >= 85 ? '#16a34a' : audit.score >= 60 ? '#d97706' : '#dc2626';

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1200, background: 'rgba(15, 23, 42, 0.72)', display: 'grid', placeItems: 'center', padding: '16px' }} onClick={onClose}>
      <div style={{ width: '100%', maxWidth: '680px', background: 'var(--surface)', borderRadius: 'var(--r-lg)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-lg)', overflow: 'hidden' }} onClick={(e) => e.stopPropagation()}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Globe size={18} color="#7e22ce" />
            <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>Amélioration & Finalisation Page Web</h2>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose}><X size={18} /></button>
        </div>

        <div style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px', maxHeight: '76vh', overflowY: 'auto' }}>
          {/* Score et indicateurs Web */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
            <div style={{ padding: '10px', background: 'var(--surface-2)', borderRadius: 'var(--r)', textAlign: 'center' }}>
              <div style={{ fontSize: '20px', fontWeight: 800, color: scoreColor }}>{audit.score}%</div>
              <div style={{ fontSize: '11px', color: 'var(--text-3)' }}>Score Web</div>
            </div>
            <div style={{ padding: '10px', background: 'var(--surface-2)', borderRadius: 'var(--r)', textAlign: 'center' }}>
              <div style={{ fontSize: '15px', fontWeight: 700 }}>{audit.contrastRatio}:1</div>
              <div style={{ fontSize: '11px', color: 'var(--text-3)' }}>Contraste WCAG</div>
            </div>
            <div style={{ padding: '10px', background: 'var(--surface-2)', borderRadius: 'var(--r)', textAlign: 'center' }}>
              <div style={{ fontSize: '15px', fontWeight: 700 }}>{audit.buttonCount} / {audit.formCount}</div>
              <div style={{ fontSize: '11px', color: 'var(--text-3)' }}>Boutons / Forms</div>
            </div>
            <div style={{ padding: '10px', background: 'var(--surface-2)', borderRadius: 'var(--r)', textAlign: 'center' }}>
              <div style={{ fontSize: '15px', fontWeight: 700 }}>{fmtKb(audit.diagnostics.optimizedEstimatedBytes)}</div>
              <div style={{ fontSize: '11px', color: 'var(--text-3)' }}>Poids estimé</div>
            </div>
          </div>

          {/* Métadonnées SEO rapides & Mode de navigation plein écran */}
          <div style={{ padding: '12px', background: 'var(--surface-2)', borderRadius: 'var(--r)', border: '1px solid var(--border)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <div>
              <label style={{ fontSize: '11px', fontWeight: 600, display: 'block', marginBottom: '3px' }}>Sous-titre / Description SEO</label>
              <input type="text" className="input input-sm" style={{ width: '100%' }} value={story.subtitle || ''} onChange={(e) => updateStory({ subtitle: e.target.value })} placeholder="Description de la page web…" />
            </div>
            <div>
              <label style={{ fontSize: '11px', fontWeight: 600, display: 'block', marginBottom: '3px' }}>Auteur / Éditeur</label>
              <input type="text" className="input input-sm" style={{ width: '100%' }} value={story.author || ''} onChange={(e) => updateStory({ author: e.target.value })} placeholder="Nom ou organisme" />
            </div>
            <WebNavSettingsPanel story={story} updateStory={updateStory} />
          </div>

          {/* Points d'amélioration détectés */}
          <div style={{ padding: '12px', background: 'var(--surface-2)', borderRadius: 'var(--r)', border: '1px solid var(--border)' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              {audit.issues.length === 0 ? <CheckCircle2 size={15} color="#16a34a" /> : <AlertTriangle size={15} color="#d97706" />}
              <span>Audit Web ({audit.issues.length} point{audit.issues.length > 1 ? 's' : ''})</span>
            </div>
            {audit.issues.length === 0 ? (
              <div style={{ fontSize: '12px', color: 'var(--text-2)' }}>Tous les critères SEO, accessibilité WCAG, interactivité et performance sont validés.</div>
            ) : (
              <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {audit.issues.map((it, i) => (
                  <li key={i} style={{ color: it.severity === 'error' ? 'var(--danger)' : it.severity === 'warning' ? '#d97706' : 'var(--text-2)' }}>
                    <strong>[{it.category.toUpperCase()}]</strong> {it.message}
                    {it.autoFixable && <span style={{ marginLeft: '6px', fontSize: '10px', padding: '1px 5px', borderRadius: '4px', background: 'rgba(126,34,206,0.14)', color: '#7e22ce', fontWeight: 600 }}>Auto</span>}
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
        </div>

        <div style={{ padding: '12px 18px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', background: 'var(--surface-2)' }}>
          <button type="button" className="btn btn-ghost" onClick={handleAutoImprove} disabled={busy !== null} style={{ border: '1px solid #7e22ce', color: '#7e22ce' }}>
            <Wand2 size={14} /> <span>{busy === 'fix' ? 'Amélioration…' : 'Améliorer (1 clic)'}</span>
          </button>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="btn btn-ghost" onClick={handlePreviewFinal} title="Ouvre la version finale servie en http:// : vidéos YouTube/Vimeo actives" style={{ border: '1px solid var(--border)' }}>
              <Globe size={14} /> <span>Aperçu final</span>
            </button>
            <button type="button" className="btn btn-ghost" onClick={handleExportAfeZip} disabled={busy !== null} style={{ border: '1px solid var(--border)' }}>
              <FolderArchive size={14} /> <span>Site AFE (ZIP)</span>
            </button>
            <button type="button" className="btn btn-primary" onClick={handleExportHtml} disabled={busy !== null}>
              <FileCode size={14} /> <span>Exporter Page Web HTML</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

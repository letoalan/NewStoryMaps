/**
 * StoryMap — Modale d'outil de récupération et réparation de sauvegardes (.storymap.json / .html)
 */

import React, { useState } from 'react';
import { X, Wrench, Upload, CheckCircle2, AlertTriangle, Download, FolderOpen } from 'lucide-react';
import type { StoryMap } from '../../types/story';
import { recoverStoryFromRawText, optimizeRecoveredMediaInBrowser, RecoveryResult } from '../../core/storyRecovery';

interface RecoveryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRecoveredImport: (story: StoryMap, openNow: boolean) => Promise<void>;
}

function fmtSize(bytes: number): string {
  return bytes >= 1_048_576 ? `${(bytes / 1_048_576).toFixed(2)} Mo` : `${Math.max(1, Math.round(bytes / 1024))} Ko`;
}

export const RecoveryModal: React.FC<RecoveryModalProps> = ({ isOpen, onClose, onRecoveredImport }) => {
  const [compressMedia, setCompressMedia] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RecoveryResult | null>(null);
  const [fileName, setFileName] = useState('');

  if (!isOpen) return null;

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true); setError(null); setResult(null); setFileName(file.name);
    try {
      const text = await file.text();
      let res = recoverStoryFromRawText(text, file.name);
      if (compressMedia) {
        const opt = await optimizeRecoveredMediaInBrowser(res.story);
        if (opt.savedBytes > 0) {
          res = {
            ...res,
            story: opt.story,
            recoveredBytes: JSON.stringify(opt.story).length,
            fixes: [...res.fixes, `Médias et logos surdimensionnés optimisés (-${fmtSize(opt.savedBytes)}).`],
          };
        }
      }
      setResult(res);
    } catch (err) {
      setError((err as Error).message || 'Échec de l’analyse du fichier.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleDownloadRepaired = () => {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result.story, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = (fileName || 'recit-recupere').replace(/\.(storymap\.)?(json|html|htm)$/i, '') + '-recupere.storymap.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleImport = async (openNow: boolean) => {
    if (!result) return;
    setBusy(true);
    try {
      await onRecoveredImport(result.story, openNow);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const savedPct = result && result.originalBytes > 0
    ? Math.max(0, Math.round(((result.originalBytes - result.recoveredBytes) / result.originalBytes) * 100))
    : 0;

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1300, background: 'rgba(15,23,42,0.6)', display: 'grid', placeItems: 'center', padding: '16px' }} onClick={onClose}>
      <div className="dialog-box" style={{ background: 'var(--surface)', borderRadius: 'var(--r-lg)', width: '100%', maxWidth: '580px', border: '1px solid var(--border)', boxShadow: 'var(--shadow-lg)', overflow: 'hidden', display: 'flex', flexDirection: 'column', maxHeight: '88vh' }} onClick={(e) => e.stopPropagation()}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--surface-2)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Wrench size={17} color="var(--accent)" />
            <h2 style={{ margin: 0, fontSize: '15px', fontWeight: 700 }}>Outil de récupération de sauvegarde</h2>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Fermer"><X size={16} /></button>
        </div>

        <div style={{ padding: '16px 18px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '12.5px' }}>
          <p style={{ margin: 0, color: 'var(--text-2)', lineHeight: 1.45 }}>
            Analysez et réparez une sauvegarde <code>.storymap.json</code>, <code>.json</code> ou <code>.html</code> trop lourde, dupliquée ou partiellement corrompue sans perdre vos pages, cartes et textes.
          </p>

          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '12px' }}>
            <input type="checkbox" checked={compressMedia} onChange={(e) => setCompressMedia(e.target.checked)} />
            <span>Compresser automatiquement les logos PNG et images surdimensionnés (recommandé)</span>
          </label>

          <label className="btn btn-primary" style={{ cursor: 'pointer', justifyContent: 'center', padding: '10px 14px' }}>
            <Upload size={15} /> <span>{busy ? 'Analyse et réparation en cours…' : 'Choisir une sauvegarde à récupérer'}</span>
            <input type="file" accept=".json,.storymap,.html,.htm,application/json,text/html" onChange={handleFile} disabled={busy} style={{ display: 'none' }} />
          </label>

          {error && (
            <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.35)', color: '#ef4444', display: 'flex', gap: '8px', alignItems: 'center' }}>
              <AlertTriangle size={15} /> <span>{error}</span>
            </div>
          )}

          {result && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '12px', borderRadius: '8px', background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                <strong style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#16a34a' }}>
                  <CheckCircle2 size={15} /> {result.story.title}
                </strong>
                <span style={{ fontSize: '11.5px', color: 'var(--text-2)' }}>
                  {fmtSize(result.originalBytes)} → <strong>{fmtSize(result.recoveredBytes)}</strong> ({savedPct > 0 ? `-${savedPct}%` : 'inchangé'})
                </span>
              </div>

              <div style={{ fontSize: '11.5px', color: 'var(--text-2)' }}>
                Mode : <strong>{result.story.mode === 'brochure' ? 'Brochure' : result.story.mode === 'rich-document' ? 'Page Web' : 'StoryMap'}</strong> · {result.story.pages?.length || 0} page(s) · {result.story.steps?.length || 0} étape(s) · {result.story.maps?.length || 0} carte(s)
              </div>

              {result.fixes.length > 0 && (
                <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  {result.fixes.map((f, i) => <li key={i}>{f}</li>)}
                </ul>
              )}
              {result.warnings.length > 0 && (
                <div style={{ fontSize: '11.5px', color: '#d97706' }}>{result.warnings.join(' ')}</div>
              )}
            </div>
          )}
        </div>

        <div style={{ padding: '12px 18px', borderTop: '1px solid var(--border)', background: 'var(--surface-2)', display: 'flex', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-ghost" onClick={handleDownloadRepaired} disabled={!result || busy}>
            <Download size={14} /> <span>Télécharger corrigé (.json)</span>
          </button>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="btn btn-ghost" onClick={() => handleImport(false)} disabled={!result || busy}>Importer</button>
            <button type="button" className="btn btn-primary" onClick={() => handleImport(true)} disabled={!result || busy}>
              <FolderOpen size={14} /> <span>Importer &amp; Ouvrir</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

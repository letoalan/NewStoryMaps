/**
 * StoryMap — Panneau d'analyse et d'optimisation AFE avant export (Partager & Exporter)
 */

import React, { useMemo, useState } from 'react';
import { StoryMap } from '../../types/story';
import { analyzeStoryForOptimization, type OptimizationReport } from '../../core/htmlOptimizer';
import { exportOptimizedStandaloneHTML, exportStoryToAfeZip } from '../../core/ioExportOptimized';
import { Sparkles, FileCode, FolderArchive, AlertTriangle, CheckCircle2 } from 'lucide-react';

interface ShareOptimizerPanelProps {
  story: StoryMap;
}

function formatKb(bytes: number): string {
  if (bytes >= 1_048_576) return `${(bytes / 1_048_576).toFixed(2)} Mo`;
  return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
}

export const ShareOptimizerPanel: React.FC<ShareOptimizerPanelProps> = ({ story }) => {
  const [compressImages, setCompressImages] = useState(true);
  const [cleanBoilerplate, setCleanBoilerplate] = useState(true);
  const [maxLines, setMaxLines] = useState(195);
  const [busy, setBusy] = useState<'html' | 'afe' | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const diag = useMemo(() => analyzeStoryForOptimization(story), [story]);

  const handleHtml = async () => {
    try {
      setBusy('html');
      const rep: OptimizationReport = await exportOptimizedStandaloneHTML(story, { compressImages, cleanBoilerplate });
      setFeedback(`HTML optimisé exporté (${formatKb(rep.optimizedBytes)}, -${rep.savedPercent}%, ${rep.dedupedAssets} actif(s) dédupliqué(s)).`);
    } finally {
      setBusy(null);
    }
  };

  const handleAfeZip = async () => {
    try {
      setBusy('afe');
      const res = await exportStoryToAfeZip(story, { compressImages, cleanBoilerplate, maxLinesPerFile: maxLines });
      setFeedback(`Bundle AFE ZIP généré : ${res.fileCount} fichiers (dont ${res.assetCount} média(s), ${res.chunkCount} chunk(s) <= ${maxLines} lignes + Wiki).`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div style={{ padding: '12px', borderRadius: '10px', background: 'var(--surface-2)', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '13px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Sparkles size={15} color="var(--accent)" /> Optimiseur de sortie AFE
        </span>
        <span style={{ fontSize: '11px', color: 'var(--text-3)' }}>
          HTML brut ~{formatKb(diag.rawEstimatedBytes)} → optimisé ~{formatKb(diag.optimizedEstimatedBytes)}
        </span>
      </div>

      {/* Diagnostic synthétique */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', fontSize: '11px' }}>
        <div style={{ padding: '6px 8px', background: 'var(--surface)', borderRadius: '6px', border: '1px solid var(--border)' }}>
          <div style={{ color: 'var(--text-3)' }}>Images / Base64</div>
          <strong>{diag.totalImages} ({diag.duplicateImages} doublon{diag.duplicateImages > 1 ? 's' : ''})</strong>
        </div>
        <div style={{ padding: '6px 8px', background: 'var(--surface)', borderRadius: '6px', border: '1px solid var(--border)' }}>
          <div style={{ color: 'var(--text-3)' }}>Images lourdes</div>
          <strong>{diag.heavyImages} (&gt; 450 Ko)</strong>
        </div>
        <div style={{ padding: '6px 8px', background: 'var(--surface)', borderRadius: '6px', border: '1px solid var(--border)' }}>
          <div style={{ color: 'var(--text-3)' }}>Textes modèles / Alt</div>
          <strong>{diag.emptyOrBoilerplateBlocks} / {diag.missingAltCount} alt</strong>
        </div>
      </div>

      {(diag.heavyImages > 0 || diag.suspectUrls.length > 0) && (
        <div style={{ fontSize: '11px', color: '#b45309', background: 'rgba(245, 158, 11, 0.12)', padding: '6px 8px', borderRadius: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <AlertTriangle size={13} style={{ flexShrink: 0 }} />
          <span>
            {diag.heavyImages > 0 ? `${diag.heavyImages} image(s) volumineuse(s) compressée(s) à l'export. ` : ''}
            {diag.suspectUrls.length > 0 ? `${diag.suspectUrls.length} URL(s) externe(s) à vérifier.` : ''}
          </span>
        </div>
      )}

      {/* Options */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '11.5px' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
          <input type="checkbox" checked={compressImages} onChange={(e) => setCompressImages(e.target.checked)} />
          <span>Compresser & redimensionner les photos base64 (max 1600 px)</span>
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
          <input type="checkbox" checked={cleanBoilerplate} onChange={(e) => setCleanBoilerplate(e.target.checked)} />
          <span>Supprimer les blocs vides et textes modèles résiduels</span>
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span>Découpage modulaire ZIP (lignes max/fichier) :</span>
          <input type="number" min={80} max={200} value={maxLines} onChange={(e) => setMaxLines(Math.max(80, Math.min(200, Number(e.target.value) || 195)))} className="input input-sm" style={{ width: '68px' }} />
        </label>
      </div>

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-primary btn-sm" onClick={handleHtml} disabled={busy !== null}>
          <FileCode size={14} /> {busy === 'html' ? 'Optimisation…' : 'HTML autonome optimisé'}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={handleAfeZip} disabled={busy !== null} style={{ border: '1px solid var(--border)' }}>
          <FolderArchive size={14} /> {busy === 'afe' ? 'Génération…' : 'Site modulaire AFE (ZIP)'}
        </button>
      </div>

      {feedback && (
        <div style={{ fontSize: '11px', color: 'var(--success, #16a34a)', display: 'flex', alignItems: 'center', gap: '5px', fontWeight: 600 }}>
          <CheckCircle2 size={13} /> <span>{feedback}</span>
        </div>
      )}
    </div>
  );
};

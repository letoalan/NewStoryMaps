/**
 * StoryMap — Outil dédié de placement, redimensionnement et détourage du logo Hero (rétrocompatible)
 */

import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { HeroConfig } from '../../types/theme';
import { HERO_LOGO_ANCHORS, resolveHeroLogoPlacement, resetHeroLogoPlacementPatch } from '../../core/heroCartouche';
import { autoCutoutLogo } from '../../core/logoCutout';
import { X, Scissors, Upload, RotateCcw, Check, Move } from 'lucide-react';

interface HeroLogoToolModalProps {
  isOpen: boolean;
  onClose: () => void;
  hero: HeroConfig;
  logoUrl?: string;
  veilCss?: string;
  previewBgImg?: string;
  previewTitle?: string;
  onApply: (heroPatch: Partial<HeroConfig>, nextLogoUrl?: string) => void;
}

const HeroLogoToolInner: React.FC<Omit<HeroLogoToolModalProps, 'isOpen'>> = ({
  onClose, hero, logoUrl = '', veilCss = 'linear-gradient(135deg, rgba(15,23,42,0.7), rgba(15,23,42,0.35))', previewBgImg, previewTitle = 'Titre du Hero', onApply,
}) => {
  const [draft, setDraft] = useState<HeroConfig>({ ...hero });
  const [draftLogo, setDraftLogo] = useState<string>(logoUrl);
  const [autoCut, setAutoCut] = useState<boolean>(hero.logoAutoCutout !== false);
  const [bgFailed, setBgFailed] = useState(false);
  const boundsRef = useRef<HTMLDivElement>(null);
  const lp = resolveHeroLogoPlacement(draft, false);

  const updatePosFromClient = (clientX: number, clientY: number) => {
    const rect = boundsRef.current?.getBoundingClientRect();
    if (!rect || rect.width < 10 || rect.height < 10) return;
    const xPct = Math.round(Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)));
    const yPct = Math.round(Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100)));
    setDraft((p) => ({ ...p, logoPlacement: 'custom', logoPosXPct: xPct, logoPosYPct: yPct }));
  };

  const startDragMove = (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    updatePosFromClient(e.clientX, e.clientY);
    const onMove = (mv: MouseEvent) => updatePosFromClient(mv.clientX, mv.clientY);
    const onUp = () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
    window.addEventListener('mousemove', onMove); window.addEventListener('mouseup', onUp);
  };

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    const startY = e.clientY, startSize = lp.sizePx;
    const onMove = (mv: MouseEvent) => {
      const next = Math.round(Math.max(20, Math.min(176, startSize + (mv.clientY - startY))));
      setDraft((p) => ({ ...p, logoSizePx: next }));
    };
    const onUp = () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
    window.addEventListener('mousemove', onMove); window.addEventListener('mouseup', onUp);
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = async () => {
      const raw = String(r.result || '');
      setDraftLogo(autoCut ? await autoCutoutLogo(raw) : raw);
    };
    r.readAsDataURL(f);
  };

  const handleSave = () => {
    onApply(
      { logoPlacement: draft.logoPlacement, logoPosXPct: draft.logoPosXPct, logoPosYPct: draft.logoPosYPct, logoSizePx: draft.logoSizePx, logoAutoCutout: autoCut, logoCredit: draft.logoCredit },
      draftLogo !== logoUrl ? draftLogo : undefined
    );
    onClose();
  };

  const renderedLogoH = Math.min(lp.sizePx, 176);

  const modalContent = (
    <div style={{ position: 'fixed', inset: 0, zIndex: 2200, background: 'rgba(15,23,42,0.72)', display: 'grid', placeItems: 'center', padding: '16px' }} onClick={onClose}>
      <div className="dialog-box" style={{ width: '100%', maxWidth: '720px', background: 'var(--surface)', borderRadius: 'var(--r-lg)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-lg)', overflow: 'hidden' }} onClick={(e) => e.stopPropagation()}>
        <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><Move size={17} color="var(--accent)" /><h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700 }}>Placement & Taille du Logo Hero</h3></div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose}><X size={17} /></button>
        </div>

        <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Zone interactive fidèle aux marges du Hero */}
          <div style={{ position: 'relative', width: '100%', height: '200px', borderRadius: '10px', overflow: 'hidden', background: draft.backgroundColor || '#1e293b', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', userSelect: 'none' }}>
            {previewBgImg && !bgFailed && (
              <img src={previewBgImg} alt="" onError={() => setBgFailed(true)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', pointerEvents: 'none' }} />
            )}
            <div style={{ position: 'absolute', inset: 0, background: veilCss, pointerEvents: 'none' }} />
            <div style={{ position: 'relative', zIndex: 2, color: '#fff', fontSize: '20px', fontWeight: 700, textShadow: '0 2px 8px rgba(0,0,0,0.65)', pointerEvents: 'none', maxWidth: '80%', textAlign: 'center' }}>{previewTitle}</div>

            <div ref={boundsRef} onMouseDown={startDragMove} title="Cliquer ou glisser pour positionner le logo dans la zone" style={{ position: 'absolute', inset: '8px 12px', zIndex: 4, border: '1px dashed rgba(255,255,255,0.28)', borderRadius: '6px', cursor: 'crosshair', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, borderLeft: '1px dotted rgba(255,255,255,0.18)', pointerEvents: 'none' }} />
              <div style={{ position: 'absolute', top: '50%', left: 0, right: 0, borderTop: '1px dotted rgba(255,255,255,0.18)', pointerEvents: 'none' }} />
              {draftLogo && (
                <div style={{ position: 'absolute', left: lp.leftCss, top: lp.topCss, transform: lp.transformCss, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 'fit-content', height: 'fit-content', maxWidth: '100%', maxHeight: '100%', border: '1.5px solid rgba(255,255,255,0.9)', background: 'rgba(15,23,42,0.15)', borderRadius: '4px', padding: '2px', cursor: 'grab' }}>
                  <img src={draftLogo} alt="Logo" style={{ display: 'block', height: `${renderedLogoH}px`, width: 'auto', maxWidth: '100%', objectFit: 'contain', filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.45))', pointerEvents: 'none' }} />
                  <div onMouseDown={startResize} title="Glisser verticalement pour redimensionner" style={{ position: 'absolute', right: '-6px', bottom: '-6px', width: '12px', height: '12px', background: '#ffffff', border: '2px solid var(--accent)', borderRadius: '50%', cursor: 'ns-resize', boxShadow: '0 1px 4px rgba(0,0,0,0.4)' }} />
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '164px 1fr', gap: '16px', alignItems: 'start', fontSize: '12px' }}>
            <div>
              <div style={{ fontWeight: 600, marginBottom: '6px' }}>Ancrage rapide</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
                {HERO_LOGO_ANCHORS.map((a) => {
                  const active = (draft.logoPlacement ? draft.logoPlacement === a.id : a.x === lp.xPct && a.y === lp.yPct) || (lp.xPct === a.x && lp.yPct === a.y);
                  return (
                    <button key={a.id} type="button" title={a.label} className={`btn btn-xs ${active ? 'btn-primary' : 'btn-ghost'}`} style={{ border: '1px solid var(--border)', height: '32px', fontSize: '14px', padding: 0 }} onClick={() => setDraft((p) => ({ ...p, logoPlacement: a.id, logoPosXPct: a.x, logoPosYPct: a.y }))}>
                      {a.glyph}
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div><label style={{ fontWeight: 600 }}>Horizontal X ({lp.xPct}%)</label><input type="range" min={0} max={100} value={lp.xPct} onChange={(e) => setDraft((p) => ({ ...p, logoPlacement: 'custom', logoPosXPct: Number(e.target.value), logoPosYPct: lp.yPct }))} style={{ width: '100%' }} /></div>
                <div><label style={{ fontWeight: 600 }}>Vertical Y ({lp.yPct}%)</label><input type="range" min={0} max={100} value={lp.yPct} onChange={(e) => setDraft((p) => ({ ...p, logoPlacement: 'custom', logoPosXPct: lp.xPct, logoPosYPct: Number(e.target.value) }))} style={{ width: '100%' }} /></div>
              </div>
              <div>
                <label style={{ fontWeight: 600 }}>Hauteur du logo ({lp.sizePx} px · bornée au conteneur)</label>
                <input type="range" min={20} max={180} step={2} value={lp.sizePx} onChange={(e) => setDraft((p) => ({ ...p, logoSizePx: Number(e.target.value) }))} style={{ width: '100%' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <input type="text" className="input input-sm" value={draftLogo.startsWith('data:') ? '' : draftLogo} onChange={(e) => setDraftLogo(e.target.value)} placeholder="Lien web du logo (https://...)" style={{ fontSize: '11px' }} />
                <input type="text" className="input input-sm" value={draft.logoCredit || ''} onChange={(e) => setDraft((p) => ({ ...p, logoCredit: e.target.value }))} placeholder="Citation / source externe du logo…" style={{ fontSize: '11px' }} />
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                <label className="btn btn-ghost btn-xs" style={{ border: '1px solid var(--border)', cursor: 'pointer' }}>
                  <Upload size={12} /> <span>{draftLogo ? 'Changer logo' : 'Importer logo'}</span>
                  <input type="file" accept="image/*" onChange={handleUpload} style={{ display: 'none' }} />
                </label>
                {draftLogo && (
                  <button type="button" className="btn btn-ghost btn-xs" style={{ border: '1px solid var(--border)' }} onClick={async () => setDraftLogo(await autoCutoutLogo(draftLogo))}>
                    <Scissors size={12} /> <span>Détourer le fond</span>
                  </button>
                )}
                <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={autoCut} onChange={(e) => setAutoCut(e.target.checked)} />
                  <span>Détourage auto à l’import</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        <div style={{ padding: '10px 16px', borderTop: '1px solid var(--border)', background: 'var(--surface-2)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button type="button" className="btn btn-ghost btn-xs" onClick={() => setDraft((p) => ({ ...p, ...resetHeroLogoPlacementPatch() }))}>
            <RotateCcw size={12} /> <span>Réinitialiser (défaut rétrocompatible)</span>
          </button>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>Annuler</button>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleSave}><Check size={14} /> <span>Appliquer</span></button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : null;
};

export const HeroLogoToolModal: React.FC<HeroLogoToolModalProps> = (props) => {
  if (!props.isOpen) return null;
  return <HeroLogoToolInner {...props} />;
};

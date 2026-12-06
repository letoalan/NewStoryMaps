/**
 * StoryMap — Modale Média d'arrière-plan Hero : Lien web (photo/vidéo), Citation externe & Fichier local
 */

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import type { HeroConfig } from '../../types/theme';
import { cleanGoogleRedirectUrl, parseVideoEmbedUrl } from '../../core/videoEmbed';
import { extractDomainLabel } from '../../core/mediaCitation';
import { X, Link2, Upload, Check, RotateCcw, Image as ImageIcon } from 'lucide-react';

interface HeroMediaToolModalProps {
  isOpen: boolean;
  onClose: () => void;
  hero: HeroConfig;
  onApply: (patch: Partial<HeroConfig>) => void;
}

const HeroMediaToolInner: React.FC<Omit<HeroMediaToolModalProps, 'isOpen'>> = ({ onClose, hero, onApply }) => {
  const [mediaType, setMediaType] = useState<HeroConfig['mediaType']>(hero.mediaType || 'photo');
  const [mediaUrl, setMediaUrl] = useState<string>(hero.mediaUrl || '');
  const [posterUrl, setPosterUrl] = useState<string>(hero.posterUrl || '');
  const [credit, setCredit] = useState<string>(hero.credit || '');
  const [fit, setFit] = useState<'cover' | 'contain'>(hero.fit || 'cover');
  const [imgErr, setImgErr] = useState(false);

  const handleUrlChange = (raw: string) => {
    const cleaned = cleanGoogleRedirectUrl(raw);
    setMediaUrl(cleaned);
    setImgErr(false);
    const parsed = parseVideoEmbedUrl(cleaned);
    if (parsed.isEmbed || /\.(mp4|webm|ogg|mov|m4v)(\?.*)?$/i.test(cleaned)) {
      setMediaType('video');
    } else if (cleaned && mediaType === 'none') {
      setMediaType('photo');
    }
    const dom = extractDomainLabel(cleaned);
    if (!credit.trim() && dom) setCredit(`Source : ${dom}`);
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const isVid = (f.type && f.type.startsWith('video/')) || /\.(mp4|webm|ogg|mov|m4v)$/i.test(f.name);
    const r = new FileReader();
    r.onload = () => {
      setMediaType(isVid ? 'video' : 'photo');
      setMediaUrl(String(r.result || ''));
      setImgErr(false);
    };
    r.readAsDataURL(f);
  };

  const handleSave = () => {
    onApply({
      enabled: true,
      mediaType,
      mediaUrl: mediaUrl.trim() || undefined,
      posterUrl: posterUrl.trim() || undefined,
      credit: credit.trim() || undefined,
      fit,
    });
    onClose();
  };

  const parsedVid = parseVideoEmbedUrl(mediaUrl);
  const previewSrc = mediaType === 'photo' ? mediaUrl : posterUrl;

  const content = (
    <div style={{ position: 'fixed', inset: 0, zIndex: 2200, background: 'rgba(15,23,42,0.72)', display: 'grid', placeItems: 'center', padding: '16px' }} onClick={onClose}>
      <div className="dialog-box" style={{ width: '100%', maxWidth: '580px', background: 'var(--surface)', borderRadius: 'var(--r-lg)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-lg)', overflow: 'hidden' }} onClick={(e) => e.stopPropagation()}>
        <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><ImageIcon size={17} color="var(--accent)" /><h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700 }}>Arrière-plan Hero : Lien web, Fichier & Citation</h3></div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose}><X size={17} /></button>
        </div>

        <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '12px' }}>
          <div style={{ position: 'relative', height: '130px', borderRadius: '8px', overflow: 'hidden', background: hero.backgroundColor || '#1e293b', display: 'grid', placeItems: 'center', border: '1px solid var(--border)' }}>
            {previewSrc && !imgErr ? (
              <img src={previewSrc} alt="" onError={() => setImgErr(true)} style={{ width: '100%', height: '100%', objectFit: fit }} />
            ) : mediaType === 'video' && parsedVid.isEmbed ? (
              <span style={{ color: '#cbd5e1', fontSize: '11.5px' }}>Vidéo intégrée détectée ({parsedVid.type})</span>
            ) : (
              <span style={{ color: '#94a3b8', fontSize: '11.5px' }}>{mediaType === 'none' ? 'Fond uni charte graphique' : imgErr ? 'Aperçu indisponible (lien bloqué ou invalide)' : 'Aucun média sélectionné'}</span>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div>
              <label style={{ fontWeight: 600, display: 'block', marginBottom: '3px' }}>Type d’arrière-plan</label>
              <select className="input" style={{ width: '100%' }} value={mediaType} onChange={(e) => setMediaType(e.target.value as any)}>
                <option value="photo">Photographie (Lien web / fichier)</option>
                <option value="video">Vidéo (MP4, YouTube, Vimeo)</option>
                <option value="none">Couleur unie de la charte</option>
              </select>
            </div>
            <div>
              <label style={{ fontWeight: 600, display: 'block', marginBottom: '3px' }}>Cadrage</label>
              <select className="input" style={{ width: '100%' }} value={fit} onChange={(e) => setFit(e.target.value as any)}>
                <option value="cover">Remplir (Cover)</option>
                <option value="contain">Ajuster entier (Contain)</option>
              </select>
            </div>
          </div>

          {mediaType !== 'none' && (
            <div>
              <label style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '3px' }}><Link2 size={13} /> Lien web de la ressource (Photo, MP4, YouTube, Vimeo)</label>
              <input type="text" className="input" style={{ width: '100%' }} value={mediaUrl.startsWith('data:') ? '' : mediaUrl} onChange={(e) => handleUrlChange(e.target.value)} placeholder="https://..." />
            </div>
          )}

          {mediaType === 'video' && (
            <div>
              <label style={{ fontWeight: 600, display: 'block', marginBottom: '3px' }}>Image de repli PDF (posterUrl)</label>
              <input type="text" className="input" style={{ width: '100%' }} value={posterUrl} onChange={(e) => setPosterUrl(cleanGoogleRedirectUrl(e.target.value))} placeholder="https://... (obligatoire pour export Brochure PDF)" />
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1.5fr auto', gap: '10px', alignItems: 'end' }}>
            <div>
              <label style={{ fontWeight: 600, display: 'block', marginBottom: '3px' }}>Citation / Crédit de la ressource externe</label>
              <input type="text" className="input" style={{ width: '100%' }} value={credit} onChange={(e) => setCredit(e.target.value)} placeholder="© Auteur · Wikimedia Commons / Licence" />
            </div>
            <label className="btn btn-ghost btn-sm" style={{ border: '1px solid var(--border)', cursor: 'pointer' }}>
              <Upload size={13} /> <span>Importer fichier</span>
              <input type="file" accept="image/*,video/mp4,video/webm,video/ogg" onChange={handleFile} style={{ display: 'none' }} />
            </label>
          </div>
        </div>

        <div style={{ padding: '10px 16px', borderTop: '1px solid var(--border)', background: 'var(--surface-2)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button type="button" className="btn btn-ghost btn-xs" onClick={() => { setMediaUrl(''); setPosterUrl(''); setCredit(''); setImgErr(false); }}>
            <RotateCcw size={12} /> <span>Effacer média</span>
          </button>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>Annuler</button>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleSave}><Check size={14} /> <span>Appliquer</span></button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : null;
};

export const HeroMediaToolModal: React.FC<HeroMediaToolModalProps> = (props) => {
  if (!props.isOpen) return null;
  return <HeroMediaToolInner {...props} />;
};

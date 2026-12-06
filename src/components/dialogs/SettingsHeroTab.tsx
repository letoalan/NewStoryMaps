/**
 * StoryMap — Onglet Couverture Hero de SettingsModal (Média, Voile, Logo détouré, Position & Taille)
 */

import React, { useState } from 'react';
import type { HeroConfig } from '../../types/theme';
import { parseVideoEmbedUrl, cleanGoogleRedirectUrl } from '../../core/videoEmbed';
import { autoCutoutLogo } from '../../core/logoCutout';
import { resolveHeroLogoPlacement } from '../../core/heroCartouche';
import { HeroLogoToolModal } from './HeroLogoToolModal';
import { Scissors, Move } from 'lucide-react';

interface SettingsHeroTabProps {
  hero: HeroConfig;
  primaryColor: string;
  brandLogo?: string;
  onUpdateHero: (patch: Partial<HeroConfig>) => void;
  onUpdateLogo: (logoUrl: string) => void;
}

const PLACEMENTS: Array<{ id: NonNullable<HeroConfig['logoPlacement']>; label: string }> = [
  { id: 'top-left', label: 'Haut gauche' }, { id: 'top-center', label: 'Haut centre' }, { id: 'top-right', label: 'Haut droite' },
  { id: 'center-left', label: 'Milieu gauche' }, { id: 'center', label: 'Centre' }, { id: 'center-right', label: 'Milieu droite' },
  { id: 'bottom-left', label: 'Bas gauche' }, { id: 'bottom-center', label: 'Bas centre' }, { id: 'bottom-right', label: 'Bas droite' },
  { id: 'custom', label: 'Placement libre (X/Y %)' },
];

export const SettingsHeroTab: React.FC<SettingsHeroTabProps> = ({ hero, primaryColor, brandLogo, onUpdateHero, onUpdateLogo }) => {
  const [isLogoToolOpen, setIsLogoToolOpen] = useState(false);
  const lp = resolveHeroLogoPlacement(hero, false);
  const effectiveLogo = hero.logoUrl || brandLogo || '';

  const handleCutoutNow = async () => {
    if (!effectiveLogo) return;
    const cut = await autoCutoutLogo(effectiveLogo);
    onUpdateLogo(cut);
  };

  return (
    <>
      <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600, cursor: 'pointer' }}>
        <input type="checkbox" checked={hero.enabled} onChange={(e) => onUpdateHero({ enabled: e.target.checked })} />
        <span>Activer la couverture Hero d’ouverture (conteneur transparent)</span>
      </label>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
        <div><label style={{ fontWeight: 600 }}>Type de média</label><select className="select" style={{ width: '100%' }} value={hero.mediaType} onChange={(e) => onUpdateHero({ mediaType: e.target.value as any })}><option value="photo">Photographie</option><option value="video">Vidéo (avec poster)</option><option value="none">Couleur unie</option></select></div>
        <div><label style={{ fontWeight: 600 }}>Hauteur</label><select className="select" style={{ width: '100%' }} value={hero.heightPreset || 'medium'} onChange={(e) => onUpdateHero({ heightPreset: e.target.value as any })}><option value="compact">Compacte</option><option value="medium">Moyenne</option><option value="tall">Haute</option><option value="fullscreen">Plein écran</option></select></div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '8px', alignItems: 'end' }}>
        <div><label style={{ fontWeight: 600 }}>URL du média (YouTube, Vimeo ou vidéo MP4)</label><input type="text" className="input" value={hero.mediaUrl || ''} onChange={(e) => { const c = cleanGoogleRedirectUrl(e.target.value); const p = parseVideoEmbedUrl(c); onUpdateHero({ mediaUrl: c, mediaType: p.isEmbed || /\.(mp4|webm|ogg|mov)$/i.test(c) ? 'video' : hero.mediaType }); }} placeholder="https://youtu.be/... ou https://..." /></div>
        <div><label style={{ fontWeight: 600 }}>Ou importer un fichier</label><input type="file" accept="image/*,video/mp4,video/webm,video/ogg" onChange={(e) => { const f = e.target.files?.[0]; if (!f) return; const isVid = (f.type && f.type.startsWith('video/')) || /\.(mp4|webm|ogg|mov|m4v)$/i.test(f.name); const r = new FileReader(); r.onload = () => onUpdateHero({ enabled: true, mediaType: isVid ? 'video' : 'photo', mediaUrl: String(r.result || '') }); r.readAsDataURL(f); }} style={{ fontSize: '10.5px' }} /></div>
      </div>

      {hero.mediaType === 'video' && (
        <div><label style={{ fontWeight: 600 }}>Image de repli obligatoire pour l’impression (posterUrl)</label><input type="text" className="input" value={hero.posterUrl || ''} onChange={(e) => onUpdateHero({ posterUrl: cleanGoogleRedirectUrl(e.target.value) })} placeholder="URL image poster pour brochure PDF" /></div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', gap: '8px', alignItems: 'end' }}>
        <div>
          <label style={{ fontWeight: 600 }}>Voile (Charte)</label>
          <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
            <input type="color" value={hero.veilColor || primaryColor} onChange={(e) => onUpdateHero({ veilColor: e.target.value })} style={{ height: '28px', width: '38px', padding: 0 }} />
            <button type="button" className="btn btn-ghost btn-xs" onClick={() => onUpdateHero({ veilColor: primaryColor })}>Charte</button>
          </div>
        </div>
        <div><label style={{ fontWeight: 600 }}>Opacité ({Math.round((hero.veilOpacity ?? 0.45) * 100)}%)</label><input type="range" min={0} max={0.9} step={0.05} value={hero.veilOpacity ?? 0.45} onChange={(e) => onUpdateHero({ veilOpacity: Number(e.target.value) })} style={{ width: '100%' }} /></div>
        <div><label style={{ fontWeight: 600 }}>Crédit / Source</label><input type="text" className="input" value={hero.credit || ''} onChange={(e) => onUpdateHero({ credit: e.target.value })} placeholder="© Source" /></div>
      </div>

      <div style={{ padding: '10px', borderRadius: '8px', background: 'var(--surface-2)', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <strong style={{ fontSize: '11.5px' }}>Placement & Taille du logo (bornés au Hero)</strong>
          <div style={{ display: 'flex', gap: '6px' }}>
            <button type="button" className="btn btn-primary btn-xs" onClick={() => setIsLogoToolOpen(true)}>
              <Move size={12} /> <span>Ouvrir l’outil visuel</span>
            </button>
            {effectiveLogo && (
              <button type="button" className="btn btn-ghost btn-xs" onClick={handleCutoutNow} title="Détourer automatiquement le fond du logo">
                <Scissors size={12} /> <span>Détourer</span>
              </button>
            )}
          </div>
        </div>
        <HeroLogoToolModal
          isOpen={isLogoToolOpen} onClose={() => setIsLogoToolOpen(false)} hero={hero} logoUrl={effectiveLogo}
          previewBgImg={hero.posterUrl || hero.mediaUrl || undefined} previewTitle={hero.title || 'Couverture Hero'}
          onApply={(p, nextLogo) => { onUpdateHero(p); if (nextLogo !== undefined) onUpdateLogo(nextLogo); }}
        />
        <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: '8px', alignItems: 'center' }}>
          <div>
            <label style={{ fontWeight: 600 }}>Position</label>
            <select className="select" style={{ width: '100%' }} value={hero.logoPlacement || 'top-left'} onChange={(e) => onUpdateHero({ logoPlacement: e.target.value as any })}>
              {PLACEMENTS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontWeight: 600 }}>Taille max ({lp.sizePx}px)</label>
            <input type="range" min={20} max={160} step={2} value={lp.sizePx} onChange={(e) => onUpdateHero({ logoSizePx: Number(e.target.value) })} style={{ width: '100%' }} />
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
          <div><label style={{ fontSize: '11px' }}>Position horizontale X ({lp.xPct}%)</label><input type="range" min={0} max={100} step={1} value={lp.xPct} onChange={(e) => onUpdateHero({ logoPlacement: 'custom', logoPosXPct: Number(e.target.value), logoPosYPct: lp.yPct })} style={{ width: '100%' }} /></div>
          <div><label style={{ fontSize: '11px' }}>Position verticale Y ({lp.yPct}%)</label><input type="range" min={0} max={100} step={1} value={lp.yPct} onChange={(e) => onUpdateHero({ logoPlacement: 'custom', logoPosXPct: lp.xPct, logoPosYPct: Number(e.target.value) })} style={{ width: '100%' }} /></div>
        </div>
      </div>
    </>
  );
};

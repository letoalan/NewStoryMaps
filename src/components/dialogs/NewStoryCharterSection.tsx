/**
 * StoryMap — Section Charte, Univers algorithmique (Claire/Sombre/Colorée) & Hero dans l'assistant de création
 */

import React from 'react';
import { ChevronDown, ChevronUp, Image, Navigation, Palette, FileCode } from 'lucide-react';
import { ProjectMode } from '../../types/project';
import { VehicleType } from '../../types/theme';
import type { GraphicCharterDoc, CharterContextType } from '../../types/graphicCharter';
import { FONT_CATALOG } from '../../core/themeResolver';
import { VEHICLE_CATALOG } from '../../core/vehicleCatalog';

const CONTEXT_LABELS: Array<{ id: CharterContextType; icon: string; label: string }> = [
  { id: 'light', icon: '☀️', label: 'Claire' },
  { id: 'dark', icon: '🌙', label: 'Sombre' },
  { id: 'colored', icon: '🎨', label: 'Colorée' },
];

interface NewStoryCharterSectionProps {
  mode: ProjectMode;
  showAdvanced: boolean;
  onToggleAdvanced: () => void;
  onOpenCharterModal: () => void;
  liveVariants: Record<CharterContextType, GraphicCharterDoc>;
  selectedCtx: CharterContextType;
  onSelectCtx: (ctx: CharterContextType) => void;
  logo: string;
  onLogoChange: (v: string) => void;
  logoCredit?: string;
  onLogoCreditChange?: (v: string) => void;
  headingFont: string;
  onHeadingFontChange: (v: string) => void;
  bodyFont: string;
  onBodyFontChange: (v: string) => void;
  primaryColor: string;
  onPrimaryColorChange: (v: string) => void;
  secondaryColor: string;
  onSecondaryColorChange: (v: string) => void;
  accentColor: string;
  onAccentColorChange: (v: string) => void;
  vehicle: VehicleType;
  onVehicleChange: (v: VehicleType) => void;
  heroEnabled: boolean;
  onHeroEnabledChange: (v: boolean) => void;
  heroMediaType: 'photo' | 'video';
  onHeroMediaTypeChange: (v: 'photo' | 'video') => void;
  heroMediaUrl: string;
  onHeroMediaUrlChange: (v: string) => void;
  heroPosterUrl: string;
  onHeroPosterUrlChange: (v: string) => void;
  heroCredit?: string;
  onHeroCreditChange?: (v: string) => void;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>, setter: (v: string) => void) => void;
}

export const NewStoryCharterSection: React.FC<NewStoryCharterSectionProps> = (p) => (
  <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--r)', overflow: 'hidden' }}>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--surface-2)', padding: '6px 12px', gap: '8px', flexWrap: 'wrap' }}>
      <button type="button" className="btn btn-ghost btn-xs" style={{ padding: '4px', gap: '6px' }} onClick={p.onToggleAdvanced}>
        <Palette size={14} color="var(--accent)" /><span style={{ fontWeight: 600 }}>3. Charte &amp; Univers</span>{p.showAdvanced ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>
      <div style={{ display: 'flex', gap: '4px' }} role="group" aria-label="Proposition algorithmique de charte">
        {CONTEXT_LABELS.map((c) => {
          const v = p.liveVariants[c.id];
          const active = p.selectedCtx === c.id;
          return (
            <button key={c.id} type="button" onClick={() => p.onSelectCtx(c.id)} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', borderRadius: '999px', fontSize: '11px', fontWeight: 600, cursor: 'pointer', background: v.colors.background, color: v.colors.text, border: active ? `2px solid ${v.colors.primary}` : '1px solid rgba(148,163,184,0.4)' }}>
              <span>{c.icon}</span><span>{c.label}</span>
            </button>
          );
        })}
      </div>
      <button type="button" className="btn btn-ghost btn-xs" onClick={p.onOpenCharterModal}><FileCode size={13} color="var(--accent)" /> <span>Importer charte JSON</span></button>
    </div>

    {p.showAdvanced && (
      <div style={{ padding: '12px 14px', background: 'var(--surface-2)', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '12px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <div>
            <label style={{ fontWeight: 500, display: 'block', marginBottom: '3px' }}>Logo (lien web ou fichier)</label>
            <input type="text" className="input" placeholder="https://example.com/logo.png" value={p.logo} onChange={(e) => p.onLogoChange(e.target.value)} style={{ width: '100%' }} />
            {p.onLogoCreditChange && (
              <input type="text" className="input" placeholder="Citation / source externe du logo (ex: © Auteur)" value={p.logoCredit || ''} onChange={(e) => p.onLogoCreditChange!(e.target.value)} style={{ width: '100%', marginTop: '4px', fontSize: '11px' }} />
            )}
          </div>
          <div><label style={{ fontWeight: 500, display: 'block', marginBottom: '3px' }}>Importer un logo</label><input type="file" accept="image/*" onChange={(e) => p.onFileUpload(e, p.onLogoChange)} style={{ fontSize: '11px', marginTop: '4px' }} /></div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <div><label style={{ fontWeight: 500, display: 'block', marginBottom: '3px' }}>Police de titrage</label><select className="input" value={p.headingFont} onChange={(e) => p.onHeadingFontChange(e.target.value)} style={{ width: '100%' }}>{FONT_CATALOG.map((f) => <option key={f.family} value={f.family}>{f.label} ({f.category})</option>)}</select></div>
          <div><label style={{ fontWeight: 500, display: 'block', marginBottom: '3px' }}>Police de corps</label><select className="input" value={p.bodyFont} onChange={(e) => p.onBodyFontChange(e.target.value)} style={{ width: '100%' }}>{FONT_CATALOG.map((f) => <option key={f.family} value={f.family}>{f.label} ({f.category})</option>)}</select></div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', alignItems: 'center' }}>
          <div>
            <label style={{ fontWeight: 500, display: 'block', marginBottom: '3px' }}>Couleurs (Primaire · Secondaire · Accent)</label>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}><input type="color" value={p.primaryColor} onChange={(e) => p.onPrimaryColorChange(e.target.value)} /><input type="color" value={p.secondaryColor} onChange={(e) => p.onSecondaryColorChange(e.target.value)} /><input type="color" value={p.accentColor} onChange={(e) => p.onAccentColorChange(e.target.value)} /><span style={{ fontSize: '10.5px', color: 'var(--text-3)' }}>{p.primaryColor} · {p.accentColor}</span></div>
          </div>
          <div><label style={{ fontWeight: 500, display: 'block', marginBottom: '3px' }}><Navigation size={12} /> Véhicule de parcours</label><select className="input" value={p.vehicle} onChange={(e) => p.onVehicleChange(e.target.value as VehicleType)} style={{ width: '100%' }}>{VEHICLE_CATALOG.map((v) => <option key={v.id} value={v.id}>{v.emoji} {v.label}</option>)}</select></div>
        </div>
        <div style={{ borderTop: '1px solid var(--border)', paddingTop: '8px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600, cursor: 'pointer', marginBottom: p.heroEnabled ? '8px' : 0 }}><input type="checkbox" checked={p.heroEnabled} onChange={(e) => p.onHeroEnabledChange(e.target.checked)} /><Image size={14} color="var(--accent)" /><span>Activer une couverture Hero (Photo ou Vidéo)</span></label>
          {p.heroEnabled && (
            <div style={{ display: 'grid', gridTemplateColumns: p.mode === 'brochure' ? '1fr 1fr' : '110px 1fr auto', gap: '8px', alignItems: 'center' }}>
              {p.mode !== 'brochure' && <select className="input" value={p.heroMediaType} onChange={(e) => p.onHeroMediaTypeChange(e.target.value as 'photo' | 'video')}><option value="photo">Photographie</option><option value="video">Vidéo Web</option></select>}
              <input type="text" className="input" placeholder={p.heroMediaType === 'video' ? 'URL vidéo (MP4/YouTube/Vimeo)...' : 'URL image de couverture...'} value={p.heroMediaUrl} onChange={(e) => p.onHeroMediaUrlChange(e.target.value)} />
              <input type="file" accept={p.heroMediaType === 'video' ? 'video/mp4,video/webm,video/ogg' : 'image/*'} onChange={(e) => p.onFileUpload(e, p.onHeroMediaUrlChange)} style={{ fontSize: '10.5px', maxWidth: '150px' }} />
              {p.onHeroCreditChange && (
                <input type="text" className="input" style={{ gridColumn: '1 / -1', fontSize: '11px' }} placeholder="Citation / source externe photo ou vidéo (ex: © Auteur · Domaine)" value={p.heroCredit || ''} onChange={(e) => p.onHeroCreditChange!(e.target.value)} />
              )}
              {p.heroMediaType === 'video' && <input type="text" className="input" style={{ gridColumn: '1 / -1' }} placeholder="URL image poster obligatoire pour l’impression PDF..." value={p.heroPosterUrl} onChange={(e) => p.onHeroPosterUrlChange(e.target.value)} />}
            </div>
          )}
        </div>
      </div>
    )}
  </div>
);

/**
 * StoryMap — Assistant de création d'un nouveau projet (3 modes, charte algorithmique Claire/Sombre/Colorée, Hero & Véhicules)
 */

import React, { useState, useMemo } from 'react';
import { X, Map, Layers, FileText, LayoutTemplate } from 'lucide-react';
import { ProjectBrand, ProjectMode } from '../../types/project';
import { PageFormat, PdfPageConfig } from '../../types/grid';
import { SharedThemeTokens, HeroConfig, RouteAnimationConfig, VehicleType } from '../../types/theme';
import type { GraphicCharterDoc, CharterContextType } from '../../types/graphicCharter';
import { CreateStoryOptions } from '../../types/context';
import { DEFAULT_THEME_TOKENS, isDarkColor } from '../../core/themeResolver';
import { cleanGoogleRedirectUrl } from '../../core/videoEmbed';
import { PAGE_STRUCTURAL_TEMPLATES } from '../../core/layoutTemplates';
import { createThemedHeroSvg, DEFAULT_HERO_PHOTO } from '../../core/heroRenderer';
import { bundleCharterVariants, getCharterLogoForContext } from '../../core/charterContext';
import { deriveCharterVariantsAlgorithmically } from '../../core/charterAlgorithm';
import { CharterImportModal } from './CharterImportModal';
import { NewStoryCharterSection } from './NewStoryCharterSection';
import { BrochurePdfSizePanel } from './BrochurePdfSizePanel';

interface NewStoryModalProps {
  isOpen: boolean;
  initialMode?: ProjectMode;
  onClose: () => void;
  onCreate: (opts: CreateStoryOptions) => void;
}

export const NewStoryModal: React.FC<NewStoryModalProps> = ({ isOpen, initialMode = 'storymap', onClose, onCreate }) => {
  const [title, setTitle] = useState(''), [mode, setMode] = useState<ProjectMode>(initialMode);
  const [format, setFormat] = useState<PageFormat>('a4-portrait'), [templateId, setTemplateId] = useState<string>('');
  const [pdfPageConfig, setPdfPageConfig] = useState<PdfPageConfig>({ preset: 'a4', orientation: 'portrait', marginMm: 15 });
  const [cornerStyle, setCornerStyle] = useState<'rounded' | 'square'>('rounded'), [showAdvanced, setShowAdvanced] = useState(false);
  const [logo, setLogo] = useState(''), [logoCredit, setLogoCredit] = useState(''), [headingFont, setHeadingFont] = useState('Inter'), [bodyFont, setBodyFont] = useState('Inter');
  const [primaryColor, setPrimaryColor] = useState('#0b7fb0'), [secondaryColor, setSecondaryColor] = useState('#161b25'), [accentColor, setAccentColor] = useState('#ffcf5c');
  const [selectedCtx, setSelectedCtx] = useState<CharterContextType>('light');
  const [vehicle, setVehicle] = useState<VehicleType>('none'), [heroEnabled, setHeroEnabled] = useState(false);
  const [heroMediaType, setHeroMediaType] = useState<'photo' | 'video'>('photo'), [heroMediaUrl, setHeroMediaUrl] = useState(''), [heroPosterUrl, setHeroPosterUrl] = useState(''), [heroCredit, setHeroCredit] = useState('');
  const [isCharterModalOpen, setIsCharterModalOpen] = useState(false), [importedCharter, setImportedCharter] = useState<GraphicCharterDoc | null>(null);

  const liveVariants = useMemo(() => {
    const base: GraphicCharterDoc = importedCharter || {
      schemaVersion: '1.0.0', kind: 'graphic-charter', context: 'light',
      project: { name: title || 'Nouveau projet' },
      logo: { variants: { primary: logo || null, light: null, dark: null } },
      colors: { primary: primaryColor, secondary: secondaryColor, accent: accentColor, text: '#1a1816', background: '#FFFFFF', surface: '#F3F4F4' },
      typography: { heading: { family: headingFont, sizePx: 32 }, body: { family: bodyFont, sizePx: 16 } },
      layout: { radiusPx: cornerStyle === 'square' ? 0 : 8 },
    };
    return deriveCharterVariantsAlgorithmically(base, importedCharter?.variants);
  }, [importedCharter, title, logo, primaryColor, secondaryColor, accentColor, headingFont, bodyFont, cornerStyle]);

  if (!isOpen) return null;

  const applyVariantSelection = (ctx: CharterContextType, sourceBundle?: Record<CharterContextType, GraphicCharterDoc>) => {
    const v = (sourceBundle || liveVariants)[ctx];
    setSelectedCtx(ctx);
    if (v.colors.primary) setPrimaryColor(v.colors.primary);
    if (v.colors.secondary) setSecondaryColor(v.colors.secondary);
    setAccentColor(v.colors.accent || v.colors.primary);
    if (v.typography?.heading?.family) setHeadingFont(v.typography.heading.family);
    if (v.typography?.body?.family) setBodyFont(v.typography.body.family);
    if (v.layout?.radiusPx !== undefined) setCornerStyle(v.layout.radiusPx === 0 ? 'square' : 'rounded');
    const resLogo = getCharterLogoForContext(v, ctx) || v.logo?.variants?.primary || v.logo?.variants?.light || v.logo?.variants?.dark;
    if (resLogo) setLogo(resLogo);
  };

  const handleApplyCharter = (doc: GraphicCharterDoc) => {
    const derived = deriveCharterVariantsAlgorithmically(doc, doc.variants);
    const bundled = bundleCharterVariants(derived, doc.context || 'light');
    setImportedCharter(bundled);
    if ((!title.trim() || title.startsWith('Nouvelle ') || title.startsWith('Nouveau ')) && doc.project?.name) setTitle(doc.project.name);
    applyVariantSelection(doc.context || 'light', derived);
    setShowAdvanced(true);
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>, setter: (v: string) => void) => {
    const file = e.target.files?.[0]; if (!file) return;
    const reader = new FileReader(); reader.onload = () => setter(String(reader.result || '')); reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedTitle = title.trim() || (mode === 'storymap' ? 'Nouvelle StoryMap' : mode === 'rich-document' ? 'Nouvelle Page Web' : 'Nouvelle Brochure');
    const activeDoc = liveVariants[selectedCtx];
    const pageBg = activeDoc.colors.background || '#ffffff', surfBg = activeDoc.colors.surface || '#ffffff', txtCol = activeDoc.colors.text || '#1a1816';
    const isDark = isDarkColor(pageBg);
    const effPrim = importedCharter ? activeDoc.colors.primary : primaryColor;
    const effSec = importedCharter ? activeDoc.colors.secondary : secondaryColor;
    const effAcc = importedCharter ? (activeDoc.colors.accent || effPrim) : accentColor;
    const effLogo = logo || getCharterLogoForContext(activeDoc, selectedCtx) || undefined;
    const effLogoCredit = logoCredit.trim() || undefined, effHeroCredit = heroCredit.trim() || undefined;
    const brand: ProjectBrand = { logo: effLogo, logoCredit: effLogoCredit, primaryFont: headingFont, secondaryFont: bodyFont, fontTitle: headingFont, fontBody: bodyFont, colors: [effPrim, effSec, effAcc], primaryColor: effPrim, secondaryColor: effSec };
    const themeTokens: Partial<SharedThemeTokens> = {
      ...DEFAULT_THEME_TOKENS, logo: effLogo, logoCredit: effLogoCredit, headingFont, bodyFont, fontTitle: headingFont, fontBody: bodyFont,
      primaryColor: effPrim, secondaryColor: effSec, accentColor: effAcc, pageBackground: pageBg, surfaceBackground: surfBg, textColor: txtCol,
      mutedTextColor: isDark ? 'rgba(244, 240, 232, 0.72)' : '#5c574f', borderColor: isDark ? 'rgba(244, 240, 232, 0.15)' : '#e2dfd9',
      titleSizePx: activeDoc.typography?.heading?.sizePx || (isDark ? 40 : 32), bodySizePx: activeDoc.typography?.body?.sizePx || 16,
      defaultVehicle: vehicle, radiusPx: cornerStyle === 'square' ? 0 : (activeDoc.layout?.radiusPx ?? (isDark ? 2 : 8)),
    };
    const fallbackImg = isDark ? createThemedHeroSvg(effPrim, effSec, pageBg) : DEFAULT_HERO_PHOTO;
    const hero: HeroConfig | undefined = heroEnabled || mode !== 'storymap' ? {
      enabled: true, mediaType: heroMediaType, mediaUrl: cleanGoogleRedirectUrl(heroMediaUrl) || (heroMediaType === 'photo' ? fallbackImg : undefined), posterUrl: cleanGoogleRedirectUrl(heroPosterUrl) || fallbackImg,
      fit: 'cover', focalPoint: { x: 50, y: 50 }, veilStyle: 'gradient', veilColor: effPrim, veilOpacity: 0.45, heightPreset: 'medium', contentAlign: 'center', title: resolvedTitle, logoUrl: effLogo, logoCredit: effLogoCredit, credit: effHeroCredit,
    } : undefined;
    const routeAnimation: RouteAnimationConfig | undefined = vehicle !== 'none' ? { enabled: true, vehicle, durationSec: 4, durationMs: 4000, loop: true, orientToRoute: true, progressiveTrail: true, cameraFollow: true, pace: 'normal', climbProfile: 'balanced' } : undefined;
    const resolvedFmt: PageFormat = mode === 'brochure' ? (pdfPageConfig.orientation === 'landscape' ? 'a4-landscape' : 'a4-portrait') : format;
    onCreate({
      title: resolvedTitle, mode, format: resolvedFmt, pdfPageConfig: mode === 'brochure' ? pdfPageConfig : undefined,
      brand: showAdvanced || importedCharter || selectedCtx !== 'light' ? brand : undefined,
      themeTokens: showAdvanced || cornerStyle === 'square' || importedCharter || selectedCtx !== 'light' ? themeTokens : undefined,
      hero, routeAnimation, templateId: templateId || undefined, graphicCharter: bundleCharterVariants(liveVariants, selectedCtx),
    });
    onClose();
  };

  const handleModeKeyDown = (m: ProjectMode, e: React.KeyboardEvent) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setMode(m); } };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1100, backgroundColor: 'rgba(0,0,0,0.5)', display: 'grid', placeItems: 'center', padding: '16px' }} onClick={onClose}>
      <div className="dialog-box" style={{ background: 'var(--surface)', borderRadius: 'var(--r-lg)', width: '100%', maxWidth: '600px', border: '1px solid var(--border)', boxShadow: 'var(--shadow-lg)', maxHeight: '92vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }} onClick={(e) => e.stopPropagation()}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2 style={{ fontSize: '16px', fontWeight: 600, margin: 0 }}>Créer un nouveau projet</h2>
          <button className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Fermer"><X size={18} /></button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding: '18px 20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>1. Choisissez le mode de restitution</label>
            <div role="radiogroup" aria-label="Mode de projet" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
              <div role="radio" aria-checked={mode === 'storymap'} tabIndex={0} onKeyDown={(e) => handleModeKeyDown('storymap', e)} style={{ border: mode === 'storymap' ? '2px solid var(--accent)' : '1px solid var(--border)', borderRadius: 'var(--r)', padding: '10px', cursor: 'pointer', background: mode === 'storymap' ? 'var(--accent-soft)' : 'var(--surface-2)', outline: 'none' }} onClick={() => setMode('storymap')}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}><Map size={16} color="var(--accent)" /><span style={{ fontSize: '12px', fontWeight: 700 }}>StoryMap</span></div>
                <p style={{ fontSize: '11px', color: 'var(--text-2)', margin: 0, lineHeight: 1.3 }}>Récit guidé, carte 3D, grille par étape &amp; tableur.</p>
              </div>
              <div role="radio" aria-checked={mode === 'rich-document'} tabIndex={0} onKeyDown={(e) => handleModeKeyDown('rich-document', e)} style={{ border: mode === 'rich-document' ? '2px solid #7e22ce' : '1px solid var(--border)', borderRadius: 'var(--r)', padding: '10px', cursor: 'pointer', background: mode === 'rich-document' ? 'rgba(126, 34, 206, 0.08)' : 'var(--surface-2)', outline: 'none' }} onClick={() => setMode('rich-document')}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}><Layers size={16} color="#7e22ce" /><span style={{ fontSize: '12px', fontWeight: 700 }}>Page Web</span></div>
                <p style={{ fontSize: '11px', color: 'var(--text-2)', margin: 0, lineHeight: 1.3 }}>Grille web, boutons d’action, formulaire client &amp; cartes.</p>
              </div>
              <div role="radio" aria-checked={mode === 'brochure'} tabIndex={0} onKeyDown={(e) => handleModeKeyDown('brochure', e)} style={{ border: mode === 'brochure' ? '2px solid #b45309' : '1px solid var(--border)', borderRadius: 'var(--r)', padding: '10px', cursor: 'pointer', background: mode === 'brochure' ? 'rgba(180, 83, 9, 0.08)' : 'var(--surface-2)', outline: 'none' }} onClick={() => setMode('brochure')}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}><FileText size={16} color="#b45309" /><span style={{ fontSize: '12px', fontWeight: 700 }}>Brochure</span></div>
                <p style={{ fontSize: '11px', color: 'var(--text-2)', margin: 0, lineHeight: 1.3 }}>Mise en page imprimable, repères numérotés &amp; PDF.</p>
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: mode === 'storymap' ? '1fr' : mode === 'brochure' ? '1.8fr 1fr 1fr' : '1.6fr 1fr 1fr 1fr', gap: '8px' }}>
            <div><label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, marginBottom: '4px' }}>2. Titre du projet</label><input type="text" className="input" style={{ width: '100%' }} placeholder={mode === 'storymap' ? 'Ex: Le tour du monde' : 'Ex: Atlas territorial 2026'} value={title} onChange={(e) => setTitle(e.target.value)} autoFocus /></div>
            {mode !== 'storymap' && (
              <>
                {mode !== 'brochure' && (
                  <div><label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, marginBottom: '4px' }}>Format</label><select className="input" style={{ width: '100%' }} value={format} onChange={(e) => setFormat(e.target.value as PageFormat)}><option value="responsive">Responsive</option><option value="screen-16-9">Écran 16/9</option><option value="a4-portrait">A4 Portrait</option><option value="a4-landscape">A4 Paysage</option></select></div>
                )}
                <div><label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, marginBottom: '4px' }}><LayoutTemplate size={12} /> Structure</label><select className="input" style={{ width: '100%' }} value={templateId} onChange={(e) => setTemplateId(e.target.value)}><option value="">Grille libre</option>{PAGE_STRUCTURAL_TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></div>
                <div><label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, marginBottom: '4px' }}>Bords</label><select className="input" style={{ width: '100%' }} value={cornerStyle} onChange={(e) => setCornerStyle(e.target.value as 'rounded' | 'square')}><option value="rounded">Arrondis</option><option value="square">Carrés</option></select></div>
              </>
            )}
          </div>

          {mode === 'brochure' && (
            <BrochurePdfSizePanel pdfConfig={pdfPageConfig} onChange={(next) => { setPdfPageConfig(next); setFormat(next.orientation === 'landscape' ? 'a4-landscape' : 'a4-portrait'); }} />
          )}

          <NewStoryCharterSection
            mode={mode} showAdvanced={showAdvanced} onToggleAdvanced={() => setShowAdvanced(!showAdvanced)} onOpenCharterModal={() => setIsCharterModalOpen(true)}
            liveVariants={liveVariants} selectedCtx={selectedCtx} onSelectCtx={(c) => applyVariantSelection(c)}
            logo={logo} onLogoChange={setLogo} logoCredit={logoCredit} onLogoCreditChange={setLogoCredit} headingFont={headingFont} onHeadingFontChange={setHeadingFont} bodyFont={bodyFont} onBodyFontChange={setBodyFont}
            primaryColor={primaryColor} onPrimaryColorChange={setPrimaryColor} secondaryColor={secondaryColor} onSecondaryColorChange={setSecondaryColor}
            accentColor={accentColor} onAccentColorChange={setAccentColor} vehicle={vehicle} onVehicleChange={setVehicle}
            heroEnabled={heroEnabled} onHeroEnabledChange={setHeroEnabled} heroMediaType={heroMediaType} onHeroMediaTypeChange={setHeroMediaType}
            heroMediaUrl={heroMediaUrl} onHeroMediaUrlChange={setHeroMediaUrl} heroPosterUrl={heroPosterUrl} onHeroPosterUrlChange={setHeroPosterUrl}
            heroCredit={heroCredit} onHeroCreditChange={setHeroCredit}
            onFileUpload={handleFile}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}><button type="button" className="btn btn-ghost" onClick={onClose}>Annuler</button><button type="submit" className="btn btn-primary">Créer le projet</button></div>
        </form>
      </div>
      <CharterImportModal isOpen={isCharterModalOpen} onClose={() => setIsCharterModalOpen(false)} onApply={handleApplyCharter} initialCharter={importedCharter} />
    </div>
  );
};

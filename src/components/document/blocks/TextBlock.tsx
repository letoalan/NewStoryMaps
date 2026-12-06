/**
 * StoryMap — Blocs textuels (Titre, Texte riche, Encadré, Source, Légende) isolés du thème UI (N2.11)
 */

import React, { useState } from 'react';
import { Block } from '../../../types/project';
import { ResolvedVisualStyle, HeroConfig } from '../../../types/theme';
import { createThemedHeroSvg } from '../../../core/heroRenderer';
import { parseVideoEmbedUrl } from '../../../core/videoEmbed';
import { resolveHeroCartoucheStyle, resolveHeroLogoPlacement } from '../../../core/heroCartouche';
import { mergeHeroCredits } from '../../../core/mediaCitation';
import { hexToRgba, isDarkColor } from '../../../core/themeResolver';
import { HeroLogoToolModal } from '../../dialogs/HeroLogoToolModal';
import { HeroMediaToolModal } from '../../dialogs/HeroMediaToolModal';
import { WysiwygText } from '../WysiwygText';
import { Link2, Upload, Move } from 'lucide-react';

interface TextBlockProps {
  block: Block;
  onChange: (patch: Record<string, unknown>) => void;
  isEditable?: boolean;
  visualStyle?: ResolvedVisualStyle;
  hero?: HeroConfig | null;
  onUpdateHero?: (patch: Partial<HeroConfig>) => void;
  subtitle?: string;
  heroBottomNode?: React.ReactNode;
}

export const TextBlock: React.FC<TextBlockProps> = ({ block, onChange, isEditable = true, visualStyle, hero, onUpdateHero, subtitle, heroBottomNode }) => {
  const [isLogoToolOpen, setIsLogoToolOpen] = useState(false);
  const [isMediaToolOpen, setIsMediaToolOpen] = useState(false);
  const rawContent = (block.data.text as string) || '';
  const level = (block.data.level as number) || 2;
  const binding = block.binding;

  const txtColor = visualStyle?.textColor || 'inherit';
  const mutedColor = visualStyle?.mutedTextColor || txtColor;
  const accentColor = visualStyle?.accentColor || 'var(--accent)';
  const headingFont = visualStyle?.headingFont || 'inherit';
  const bodyFont = visualStyle?.bodyFont || 'inherit';
  const titleSize = visualStyle?.titleSizePx || 28;
  const bodySize = visualStyle?.bodySizePx ? `${visualStyle.bodySizePx}px` : '15px';
  const isDark = isDarkColor(visualStyle?.surfaceBackground || visualStyle?.pageBackground);

  const handleHtmlChange = (html: string) => onChange({ text: html });

  const renderBindingBadge = () => {
    if (!binding) return null;
    return (
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', alignSelf: 'flex-start', background: hexToRgba(visualStyle?.secondaryColor || '#B8A1E3', 0.28), color: '#ffffff', border: `1px solid ${visualStyle?.secondaryColor || accentColor}`, padding: '1px 7px', borderRadius: '999px', fontSize: '10px', fontWeight: 600, marginBottom: '4px' }}>
        <Link2 size={10} />
        <span>{binding.numberIndex ? `#${binding.numberIndex} ` : ''}{binding.action || 'focus'}</span>
      </div>
    );
  };

  const inlineFieldBase: React.CSSProperties = {
    width: '100%',
    background: 'transparent',
    color: txtColor,
    fontFamily: bodyFont,
    border: '1px solid transparent',
    borderRadius: '4px',
    outline: 'none',
    padding: '2px 4px',
  };

  if (block.type === 'title') {
    if (hero?.enabled) {
      const parsedVid = parseVideoEmbedUrl(hero.mediaUrl);
      const isVid = Boolean(hero.mediaUrl && (hero.mediaType === 'video' || parsedVid.isEmbed || hero.mediaUrl.startsWith('data:video/') || /\.(mp4|webm|ogg|mov|m4v)(\?.*)?$/i.test(hero.mediaUrl)));
      const prim = visualStyle?.primaryColor || (isDark ? '#E9B949' : '#0b7fb0');
      const sec = visualStyle?.secondaryColor || (isDark ? '#B8A1E3' : '#0284c7');
      const bg = visualStyle?.pageBackground || (isDark ? '#111827' : '#ffffff');
      const bgImg = hero.mediaUrl || hero.posterUrl || createThemedHeroSvg(prim, sec, bg);
      const heroLogo = hero.logoUrl || visualStyle?.logo;
      const vOpacity = Math.max(0, Math.min(1, hero.veilOpacity ?? 0.45));
      const veil = hero.veilStyle === 'solid' ? hexToRgba(prim, vOpacity) : `linear-gradient(135deg, ${hexToRgba(prim, Math.min(0.85, vOpacity * 1.1))} 0%, ${hexToRgba(sec, Math.min(0.75, vOpacity * 1.2))} 100%)`;
      const playVideo = (el: HTMLVideoElement | null) => {
        if (!el) return;
        el.defaultMuted = true; el.muted = true; el.playsInline = true;
        const p = el.play();
        if (p && typeof p.catch === 'function') p.catch(() => { const r = () => { el.muted = true; el.play().catch(() => { }); window.removeEventListener('click', r); }; window.addEventListener('click', r, { once: true }); });
      };
      const cartouche = resolveHeroCartoucheStyle({ hero, primaryColor: prim, surfaceBackground: visualStyle?.surfaceBackground, pageBackground: bg, textColor: visualStyle?.textColor, radiusCss: visualStyle?.radiusCss });
      const logoLayout = resolveHeroLogoPlacement(hero, true);
      const heroTitlePx = Math.min(titleSize, 26);
      const handleLogoDrag = (e: React.MouseEvent<HTMLImageElement>) => {
        if (!isEditable || !onUpdateHero) return;
        e.preventDefault(); e.stopPropagation();
        const box = e.currentTarget.parentElement?.getBoundingClientRect();
        if (!box || box.width < 10 || box.height < 10) return;
        const onMove = (mv: MouseEvent) => {
          const xPct = Math.round(Math.max(0, Math.min(100, ((mv.clientX - box.left) / box.width) * 100)));
          const yPct = Math.round(Math.max(0, Math.min(100, ((mv.clientY - box.top) / box.height) * 100)));
          onUpdateHero({ logoPlacement: 'custom', logoPosXPct: xPct, logoPosYPct: yPct });
        };
        const onUp = () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
        window.addEventListener('mousemove', onMove); window.addEventListener('mouseup', onUp);
      };
      return (
        <div style={{ position: 'relative', width: '100%', height: '100%', minHeight: '64px', overflow: 'hidden', borderRadius: visualStyle?.radiusCss, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: cartouche.alignItems, padding: '8px 14px' }}>
          {isVid ? (
            parsedVid.isEmbed ? (
              <iframe src={parsedVid.embedUrl} title="Vidéo de fond" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: 'max(100%, 178vh)', height: 'max(100%, 56.25vw, 540px)', minWidth: '100%', minHeight: '100%', border: 'none', pointerEvents: 'none', zIndex: 1 }} />
            ) : (
              <video ref={playVideo} src={hero.mediaUrl} poster={hero.posterUrl || bgImg} autoPlay loop muted playsInline onLoadedMetadata={(e) => { e.currentTarget.defaultMuted = true; e.currentTarget.muted = true; e.currentTarget.play().catch(() => { }); }} onCanPlay={(e) => { e.currentTarget.defaultMuted = true; e.currentTarget.muted = true; e.currentTarget.play().catch(() => { }); }} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: hero.fit || 'cover', zIndex: 1 }} />
            )
          ) : (
            <img src={bgImg} alt="Couverture" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: hero.fit || 'cover', zIndex: 1 }} />
          )}
          <div style={{ position: 'absolute', inset: 0, background: veil, zIndex: 2, pointerEvents: 'none' }} />
          {heroLogo && (
            <div style={{ position: 'absolute', inset: '8px 12px', zIndex: 4, pointerEvents: 'none', overflow: 'hidden' }}>
              <img src={heroLogo} alt="Logo" title={isEditable && onUpdateHero ? 'Glisser pour placer le logo dans le Hero' : 'Logo'} onMouseDown={handleLogoDrag} style={{ position: 'absolute', left: logoLayout.leftCss, top: logoLayout.topCss, transform: logoLayout.transformCss, height: logoLayout.maxHeightCss, maxHeight: '100%', width: 'auto', maxWidth: '100%', objectFit: 'contain', filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.45))', cursor: isEditable && onUpdateHero ? 'grab' : 'default', pointerEvents: isEditable && onUpdateHero ? 'auto' : 'none' }} />
            </div>
          )}
          <div style={{ position: 'relative', zIndex: 3, maxWidth: '88%', width: '100%', display: 'flex', flexDirection: 'column', alignItems: cartouche.alignItems, textAlign: cartouche.textAlign, gap: '3px', background: 'transparent' }}>
            {renderBindingBadge()}
            <WysiwygText value={rawContent || (isEditable ? '' : 'Nouvelle Page Web')} onChange={handleHtmlChange} isEditable={isEditable} singleLine placeholder="Nouvelle Page Web" tagName="h1" style={{ ...inlineFieldBase, fontFamily: headingFont, fontSize: `${heroTitlePx}px`, fontWeight: 700, color: '#ffffff', textAlign: cartouche.textAlign, textShadow: '0 2px 8px rgba(0,0,0,0.65)' }} />
            {(hero.subtitle || subtitle || (isEditable && onUpdateHero)) && (
              <WysiwygText value={hero.subtitle || subtitle || ''} onChange={(val) => onUpdateHero?.({ subtitle: val })} isEditable={Boolean(isEditable && onUpdateHero)} singleLine placeholder="Sous-titre de couverture (WYSIWYG)…" tagName="p" style={{ fontSize: '12px', color: 'rgba(255,255,255,0.92)', fontWeight: 500, margin: 0, textAlign: cartouche.textAlign, textShadow: '0 1px 6px rgba(0,0,0,0.65)' }} />
            )}
          </div>
          {heroBottomNode}
          {(() => { const mc = mergeHeroCredits(hero.credit, hero.logoCredit || visualStyle?.logoCredit); return mc ? <span style={{ position: 'absolute', bottom: '6px', right: '10px', zIndex: 4, fontSize: '10px', color: 'rgba(255,255,255,0.88)', background: 'rgba(15,23,42,0.62)', padding: '2px 6px', borderRadius: '4px', maxWidth: '75%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{mc}</span> : null; })()}
          {isEditable && onUpdateHero && (
            <div style={{ position: 'absolute', top: '6px', right: '6px', zIndex: 4, display: 'flex', gap: '4px', alignItems: 'center' }} onClick={(e) => e.stopPropagation()}>
              <button type="button" onClick={() => setIsLogoToolOpen(true)} style={{ background: 'rgba(15,23,42,0.8)', color: '#fff', border: '1px solid rgba(255,255,255,0.25)', borderRadius: '999px', padding: '2px 8px', fontSize: '10.5px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Move size={11} /> <span>Logo</span>
              </button>
              <button type="button" onClick={() => setIsMediaToolOpen(true)} style={{ background: 'rgba(15,23,42,0.8)', color: '#fff', border: '1px solid rgba(255,255,255,0.25)', borderRadius: '999px', padding: '2px 8px', fontSize: '10.5px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Upload size={11} /> <span>Photo/Vidéo</span>
              </button>
            </div>
          )}
          <HeroLogoToolModal isOpen={isLogoToolOpen} onClose={() => setIsLogoToolOpen(false)} hero={hero} logoUrl={heroLogo} veilCss={veil} previewBgImg={bgImg} previewTitle={rawContent.replace(/<[^>]+>/g, '') || 'Nouvelle Page Web'} onApply={(p, nextLogo) => onUpdateHero?.({ ...p, ...(nextLogo !== undefined ? { logoUrl: nextLogo } : {}) })} />
          <HeroMediaToolModal isOpen={isMediaToolOpen} onClose={() => setIsMediaToolOpen(false)} hero={hero} onApply={(p) => onUpdateHero?.(p)} />
        </div>
      );
    }
    return (
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '4px 6px', color: txtColor }}>
        {renderBindingBadge()}
        <WysiwygText value={rawContent || (isEditable ? '' : 'Titre vide')} onChange={handleHtmlChange} isEditable={isEditable} singleLine placeholder={`Titre (Niveau ${level})…`} tagName="h2" style={{ ...inlineFieldBase, fontFamily: headingFont, fontSize: level === 1 ? `${titleSize}px` : `${Math.max(16, Math.round(titleSize * 0.72))}px`, fontWeight: 700 }} />
      </div>
    );
  }

  if (block.type === 'callout') {
    return (
      <div style={{ height: '100%', padding: '10px 12px', background: isDark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(255, 255, 255, 0.14)', borderLeft: `4px solid ${accentColor}`, borderRadius: visualStyle?.radiusCss ?? '2px', display: 'flex', flexDirection: 'column', color: txtColor }}>
        {renderBindingBadge()}
        <WysiwygText
          value={rawContent}
          onChange={handleHtmlChange}
          isEditable={isEditable}
          placeholder="Texte de l’encadré mis en avant…"
          style={{ ...inlineFieldBase, minHeight: '42px', fontSize: '13.5px', lineHeight: 1.5 }}
        />
      </div>
    );
  }

  if (block.type === 'source' || block.type === 'legend') {
    return (
      <div style={{ height: '100%', display: 'flex', alignItems: 'center', padding: '4px 6px', fontSize: '11.5px', color: mutedColor }}>
        <WysiwygText
          value={rawContent}
          onChange={handleHtmlChange}
          isEditable={isEditable}
          singleLine
          placeholder={block.type === 'source' ? 'Source : OpenStreetMap…' : 'Légende : Figure 1…'}
          tagName="span"
          style={{ ...inlineFieldBase, color: mutedColor, fontSize: '11.5px' }}
        />
      </div>
    );
  }

  return (
    <div style={{ height: '100%', padding: '4px 6px', display: 'flex', flexDirection: 'column', color: txtColor }}>
      {renderBindingBadge()}
      <WysiwygText
        value={rawContent}
        onChange={handleHtmlChange}
        isEditable={isEditable}
        placeholder="Rédigez votre paragraphe de récit…"
        style={{ ...inlineFieldBase, lineHeight: 1.55, fontSize: bodySize }}
      />
    </div>
  );
};

/**
 * StoryMap — Sérialisation sécurisée des blocs pour la publication HTML enrichie & Brochure (V01/V04/V08/V09/N2/N3)
 */

import type { StoryMap } from '../types/story';
import type { Block, Page } from '../types/project';
import type { PageFormat } from '../types/grid';
import type { OutputProfile } from '../types/theme';
import { getGridDimensions } from './grid';
import { sanitizeHTML, escapeAttr, sanitizeSafeUrl, clampInt } from './sanitize';
import { resolveVisualStyle, hexToRgba, isDarkColor } from './themeResolver';
import { renderPublishedHeroHTML } from './heroRenderer';
import { isHeroMenuSlidesMode } from './heroMenuNav';
import { collectAttachedHeroNavBlocks, getHeroExtraRows, renderHeroIntegratedNavHtml } from './heroNavBlocks';
import { resolveHeroCartoucheStyle, renderHeroCartoucheInnerHtml } from './heroCartouche';
import { formatExternalCitationHtml, mergeHeroCredits } from './mediaCitation';
import { parseVideoEmbedUrl } from './videoEmbed';
import { renderPublishedButtonBlockHTML, renderPublishedFormBlockHTML } from './webFormCatalog';

export function sanitizePublishedStory(story: StoryMap, safeAccent: string): StoryMap {
  return {
    ...story,
    title: sanitizeHTML(story.title || 'Document StoryMap'),
    appearance: { ...story.appearance, accentColor: safeAccent },
    steps: story.steps || [],
    pages: (story.pages || []).map((p) => ({
      ...p,
      title: sanitizeHTML(p.title || ''),
      blocks: (p.blocks || []).map((b) => {
        const d = { ...b.data };
        if (typeof d.text === 'string') d.text = sanitizeHTML(d.text);
        if (typeof d.url === 'string') d.url = sanitizeSafeUrl(d.url);
        if (typeof d.endpointUrl === 'string') d.endpointUrl = sanitizeSafeUrl(d.endpointUrl);
        if (typeof d.alt === 'string') d.alt = sanitizeHTML(d.alt);
        if (typeof d.caption === 'string') d.caption = sanitizeHTML(d.caption);
        if (typeof d.credit === 'string') d.credit = sanitizeHTML(d.credit);
        if (typeof d.sourceUrl === 'string') d.sourceUrl = sanitizeSafeUrl(d.sourceUrl);
        if (d.level !== undefined) d.level = clampInt(d.level, 1, 6, 2);
        return { ...b, data: d };
      }),
    })),
  };
}

export function renderPublishedBlockHTML(
  b: Block,
  safeAccent: string,
  story?: Partial<StoryMap> | null,
  page?: Partial<Page> | null,
  outputProfile: OutputProfile = 'web-interactive',
  attachedHeroNavHtml = '', rowShift = 0, extraRows = 0
): string {
  const safeId = escapeAttr(b.id || 'blk');
  const colStart = clampInt(b.x, 0, 24, 0) + 1;
  const rowStart = Math.max(0, clampInt(b.y, 0, 24, 0) - rowShift) + 1;
  const colSpan = clampInt(b.w, 1, 24, 1);
  const rowSpan = clampInt(b.h, 1, 24, 1) + extraRows;
  const vStyle = resolveVisualStyle(story, page, b, outputProfile);
  const effectiveAccent = vStyle.accentColor || safeAccent;
  const isDark = isDarkColor(vStyle.surfaceBackground || vStyle.pageBackground);

  const bindingAttrs = b.binding
    ? ` data-binding-map="${escapeAttr(b.binding.mapId)}" data-binding-feature="${escapeAttr(b.binding.targetFeatureId || '')}" data-binding-action="${escapeAttr(b.binding.action || 'highlight')}"`
    : '';

  const bindingBadge = b.binding && b.type !== 'map'
    ? `<button type="button" class="binding-pill" data-action="narrative-binding" data-map-id="${escapeAttr(b.binding.mapId)}" data-feature-id="${escapeAttr(b.binding.targetFeatureId || '')}" data-binding-action="${escapeAttr(b.binding.action || 'highlight')}">#${clampInt(b.binding.numberIndex, 1, 999, 1)} · ${escapeAttr(b.binding.action || 'focus')}</button>`
    : '';

  let content = '';

  if (b.type === 'title') {
    const lvl = clampInt(b.data.level, 1, 6, 2);
    const heroConfig = page?.hero?.enabled ? page.hero : story?.hero?.enabled ? story.hero : undefined;
    if (heroConfig?.enabled) {
      const parsedVid = parseVideoEmbedUrl(heroConfig.mediaUrl);
      const isVid = (heroConfig.mediaType === 'video' || parsedVid.isEmbed || heroConfig.mediaUrl?.startsWith('data:video/') || /\.(mp4|webm|ogg|mov|m4v)/i.test(heroConfig.mediaUrl || '')) && outputProfile !== 'print';
      const imgSrc = outputProfile === 'print' || !isVid ? heroConfig.posterUrl || heroConfig.mediaUrl || '' : '';
      const vCol = (heroConfig.veilColor && heroConfig.veilColor !== '#0f172a' ? heroConfig.veilColor : vStyle.primaryColor) || '#0f172a';
      const vOp = Math.max(0, Math.min(1, heroConfig.veilOpacity ?? 0.45));
      const veil = heroConfig.veilStyle === 'solid' ? hexToRgba(vCol, vOp) : `linear-gradient(135deg, ${hexToRgba(vCol, Math.min(0.95, vOp * 1.25))} 0%, ${hexToRgba(vCol, Math.max(0.1, vOp * 0.4))} 100%)`;
      const mediaHtml = isVid && heroConfig.mediaUrl
        ? (parsedVid.isEmbed
          ? `<iframe class="hero-video hero-iframe" src="${escapeAttr(parsedVid.embedUrl)}" referrerpolicy="strict-origin-when-cross-origin" data-watch-url="${escapeAttr(parsedVid.watchUrl || heroConfig.mediaUrl)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:max(100%,178vh);height:max(100%,56.25vw,540px);min-width:100%;min-height:100%;border:none;pointer-events:none;z-index:1;"></iframe>`
          : `<video class="hero-video" src="${escapeAttr(heroConfig.mediaUrl)}" poster="${escapeAttr(heroConfig.posterUrl || '')}" autoplay loop muted playsinline style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:1;"></video>`)
        : `<img class="hero-photo" src="${escapeAttr(imgSrc)}" alt="Couverture" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:1;"/>`;
      const heroLogo = heroConfig.logoUrl || story?.brand?.logo || vStyle.logo, heroSub = heroConfig.subtitle || story?.subtitle || '';
      const cartouche = resolveHeroCartoucheStyle({ hero: heroConfig, primaryColor: vStyle.primaryColor || safeAccent, surfaceBackground: vStyle.surfaceBackground, pageBackground: vStyle.pageBackground, textColor: vStyle.textColor, radiusCss: vStyle.radiusCss });
      const cartoucheHtml = renderHeroCartoucheInnerHtml({ cartouche, hero: heroConfig, badgeHtml: bindingBadge, logoUrl: heroLogo, titleHtml: sanitizeHTML((b.data.text as string) || story?.title || ''), subtitleHtml: heroSub ? sanitizeHTML(heroSub) : '', headingFont: vStyle.headingFont, titleSizePx: Math.min(vStyle.titleSizePx || 26, 26), titleTag: `h${lvl}`, compact: true });
      const heroCreditStr = mergeHeroCredits(heroConfig.credit, heroConfig.logoCredit || vStyle.logoCredit || story?.brand?.logoCredit);
      const heroCreditHtml = heroCreditStr ? `<span class="hero-credit" style="position:absolute;bottom:6px;right:10px;z-index:4;font-size:10px;color:rgba(255,255,255,0.88);background:rgba(15,23,42,0.62);padding:2px 6px;border-radius:4px;">${sanitizeHTML(heroCreditStr)}</span>` : '';
      content = `<div class="hero-title-wrap" style="position:relative;width:100%;height:100%;overflow:hidden;border-radius:${escapeAttr(vStyle.radiusCss)};display:flex;flex-direction:column;justify-content:center;align-items:${cartouche.alignItems};padding:8px 14px;color:${cartouche.titleColor};">${mediaHtml}<div style="position:absolute;inset:0;background:${veil};z-index:2;pointer-events:none;"></div>${cartoucheHtml}${attachedHeroNavHtml}${heroCreditHtml}</div>`;
    } else {
      content = `${bindingBadge}<h${lvl} style="margin:0;color:${escapeAttr(vStyle.textColor)};font-family:${escapeAttr(vStyle.headingFont)},sans-serif;">${sanitizeHTML((b.data.text as string) || '')}</h${lvl}>`;
    }
  } else if (b.type === 'callout') {
    const calloutBg = isDark ? 'rgba(255,255,255,0.05)' : hexToRgba(effectiveAccent, 0.08);
    content = `<div style="height:100%;box-sizing:border-box;padding:10px 12px;background:${calloutBg};border-left:4px solid ${escapeAttr(effectiveAccent)};border-radius:${escapeAttr(vStyle.radiusCss)};color:${escapeAttr(vStyle.textColor)};line-height:1.5;">${bindingBadge}${sanitizeHTML((b.data.text as string) || '')}</div>`;
  } else if (b.type === 'table') {
    const hdrs = Array.isArray(b.data.headers) ? (b.data.headers as string[]) : null;
    const rows = Array.isArray(b.data.rows) ? (b.data.rows as string[][]) : [['-']];
    const tblBdr = escapeAttr(vStyle.borderColor || (isDark ? 'rgba(255,255,255,0.16)' : '#cbd5e1'));
    const thBg = isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.06)';
    const thCss = `border:1px solid ${tblBdr};padding:6px 8px;background:${thBg};color:${escapeAttr(vStyle.textColor)};text-align:left;font-weight:600;`;
    const tdCss = `border:1px solid ${tblBdr};padding:6px 8px;color:${escapeAttr(vStyle.textColor)};`;
    const headMarkup = hdrs ? `<thead><tr>${hdrs.map((h) => `<th style="${thCss}">${sanitizeHTML(String(h ?? ''))}</th>`).join('')}</tr></thead>` : '';
    const bodyMarkup = rows.map((r, ri) => {
      const cells = Array.isArray(r) ? r : [];
      return `<tr>${cells.map((c) => (!hdrs && ri === 0 ? `<th style="${thCss}">${sanitizeHTML(String(c ?? ''))}</th>` : `<td style="${tdCss}">${sanitizeHTML(String(c ?? ''))}</td>`)).join('')}</tr>`;
    }).join('');
    content = `${bindingBadge}<table style="width:100%;border-collapse:collapse;font-size:12px;">${headMarkup}<tbody>${bodyMarkup}</tbody></table>`;
  } else if (b.type === 'image' || b.type === 'gallery') {
    const contactItems = Array.isArray(b.data.contactSheetItems) ? (b.data.contactSheetItems as Array<{ url: string; caption?: string }>) : [];
    const galleryItems: Array<{ url: string; caption?: string }> = Array.isArray(b.data.items)
      ? (b.data.items as Array<{ url: string; caption?: string }>)
      : Array.isArray(b.data.images)
        ? (b.data.images as Array<string | { url: string; caption?: string }>).map((u) => (typeof u === 'string' ? { url: u, caption: '' } : { url: u?.url || '', caption: u?.caption || '' }))
        : [];
    const rawCap = (b.data.caption as string) || '', caption = escapeAttr(rawCap.replace(/<[^>]+>/g, '')), captionHtml = sanitizeHTML(rawCap);
    if ((b.data.isContactSheet || outputProfile === 'print') && (contactItems.length > 0 || galleryItems.length > 1)) {
      const sheetList = contactItems.length > 0 ? contactItems : galleryItems;
      const cells = sheetList.map((it, idx) => {
        const u = sanitizeSafeUrl(it?.url), cap = escapeAttr(it?.caption || `Photo ${idx + 1}`);
        return `<figure style="margin:0;border:1px solid #e2e8f0;border-radius:${escapeAttr(vStyle.radiusCss)};overflow:hidden;background:#f8fafc;">${u ? `<img src="${u}" alt="${cap}" style="width:100%;height:80px;object-fit:cover;display:block;"/>` : ''}<figcaption style="font-size:10px;padding:3px 6px;color:#334155;">${cap}</figcaption></figure>`;
      }).join('');
      content = `<div class="contact-sheet" style="display:grid;grid-template-columns:repeat(${Math.min(3, Math.max(1, sheetList.length))},1fr);gap:6px;">${cells}</div>`;
    } else if (b.type === 'gallery' && galleryItems.length > 1) {
      const slides = galleryItems.map((it, idx) => {
        const u = sanitizeSafeUrl(it?.url), cap = escapeAttr(it?.caption || caption || `Vue ${idx + 1}`);
        return `<img class="gallery-slide" data-gallery="${safeId}" data-idx="${idx}" src="${u}" alt="${cap}" style="display:${idx === 0 ? 'block' : 'none'};position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center;border-radius:${escapeAttr(vStyle.radiusCss)};"/>`;
      }).join('');
      content = `<div class="gallery-box" id="gal-${safeId}" data-count="${galleryItems.length}" data-cur="0" style="position:relative;width:100%;height:100%;min-height:0;overflow:hidden;border-radius:${escapeAttr(vStyle.radiusCss)};">${slides}<div style="position:absolute;bottom:6px;right:6px;background:rgba(15,23,42,0.75);color:#fff;border-radius:999px;padding:2px 8px;display:flex;gap:6px;align-items:center;z-index:5;"><button type="button" data-carousel-control="true" data-action="gallery-prev" data-gallery-id="${safeId}" aria-label="Image précédente" style="background:none;border:0;color:#fff;cursor:pointer;">◀</button><span id="gal-lbl-${safeId}" style="font-size:11px;">1/${galleryItems.length}</span><button type="button" data-carousel-control="true" data-action="gallery-next" data-gallery-id="${safeId}" aria-label="Image suivante" style="background:none;border:0;color:#fff;cursor:pointer;">▶</button></div></div>`;
    } else {
      const safeUrl = sanitizeSafeUrl(b.data.url || b.data.src || galleryItems[0]?.url);
      const citeHtml = formatExternalCitationHtml({ credit: b.data.credit as string, sourceUrl: b.data.sourceUrl as string, mediaUrl: safeUrl });
      const figTxt = [captionHtml, citeHtml ? `<span style="opacity:0.85;">${citeHtml}</span>` : ''].filter(Boolean).join(' · ');
      content = `<figure style="margin:0;height:100%;min-height:0;width:100%;display:flex;flex-direction:column;overflow:hidden;">${safeUrl ? `<div style="flex:1;position:relative;min-height:0;width:100%;"><img src="${safeUrl}" alt="${caption}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center;border-radius:${escapeAttr(vStyle.radiusCss)};"/></div>` : `<div style="flex:1;display:grid;place-items:center;background:${isDark ? 'rgba(255,255,255,0.04)' : '#f1f5f9'};color:${escapeAttr(vStyle.mutedTextColor)};font-size:11px;">Image non définie</div>`}${figTxt ? `<figcaption style="font-size:11px;color:${escapeAttr(vStyle.mutedTextColor)};padding-top:4px;">${figTxt}</figcaption>` : ''}</figure>`;
    }
  } else if (b.type === 'map') {
    const mapId = escapeAttr(((b.data.mapId as string) || b.binding?.mapId || '')), targetFeat = escapeAttr(b.binding?.targetFeatureId || '');
    const action = escapeAttr(b.binding?.action || 'highlight'), title = escapeAttr((b.data.title as string) || 'Carte interactive'), cap = escapeAttr((b.data.caption as string) || '');
    const attBg = isDark ? 'rgba(17,24,39,0.88)' : 'rgba(255,255,255,0.88)', attFg = isDark ? '#e2e8f0' : '#334155';
    content = `<div class="doc-map-wrapper" style="position:relative;width:100%;height:100%;min-height:140px;border-radius:${escapeAttr(vStyle.radiusCss)};overflow:hidden;background:${isDark ? '#0f172a' : '#e2e8f0'};"><div class="doc-map-canvas" id="doc-map-${safeId}" data-map-id="${mapId}" data-target-feature="${targetFeat}" data-action="${action}" aria-label="${title}" style="position:absolute;inset:0;width:100%;height:100%;"></div><div class="doc-map-fallback" id="doc-map-fb-${safeId}" style="display:none;position:absolute;inset:0;background:#1e293b;color:#e2e8f0;padding:12px;align-items:center;justify-content:center;text-align:center;font-size:12px;">Carte "${title}" (mode hors-ligne)</div><div class="doc-map-attrib" style="position:absolute;bottom:3px;right:5px;background:${attBg};color:${attFg};padding:1px 5px;border-radius:3px;font-size:9px;z-index:5;">${cap ? `${cap} · ` : ''}© OpenStreetMap · © CARTO</div></div>`;
  } else if (b.type === 'legend' || b.type === 'source') {
    content = `<div style="font-size:11px;color:${escapeAttr(vStyle.mutedTextColor)};font-style:${b.type === 'source' ? 'italic' : 'normal'};">${sanitizeHTML((b.data.text as string) || '')}</div>`;
  } else if (b.type === 'button' || b.type === 'hero-nav' || b.type === 'form') {
    if (outputProfile === 'print' || story?.mode === 'brochure') return '';
    content = b.type === 'form'
      ? renderPublishedFormBlockHTML(b, effectiveAccent, vStyle, story?.title || '')
      : renderPublishedButtonBlockHTML(b, effectiveAccent, vStyle);
  } else if (b.type === 'text') {
    content = `${bindingBadge}<div style="font-size:13px;line-height:1.55;color:${escapeAttr(vStyle.textColor)};font-family:${escapeAttr(vStyle.bodyFont)},sans-serif;">${sanitizeHTML((b.data.text as string) || '')}</div>`;
  } else {
    content = `<div class="unsupported-block-notice" style="padding:8px;background:#fef3c7;color:#92400e;border:1px solid #f59e0b;border-radius:4px;font-size:11px;">Bloc de type "${escapeAttr(b.type)}" non pris en charge sur ce support.</div>`;
  }

  const isHero = b.type === 'title' && Boolean((page?.hero?.enabled ? page.hero : story?.hero?.enabled ? story.hero : undefined)?.enabled);
  const blockBg = isHero ? 'transparent' : escapeAttr(vStyle.surfaceCssBackground), blockBorder = isHero ? 'none' : escapeAttr(vStyle.borderCss), blockPad = isHero ? '0' : escapeAttr(vStyle.paddingCss), blockOverflow = isHero ? 'hidden' : 'auto';

  return `<div class="block" id="block-${safeId}" data-block-type="${escapeAttr(b.type)}" data-style-mode="${escapeAttr(b.styleOverride?.styleMode || 'inherit')}"${bindingAttrs} style="grid-column:${colStart} / span ${colSpan};grid-row:${rowStart} / span ${rowSpan};z-index:${typeof b.zIndex === 'number' ? b.zIndex : 1};background:${blockBg};border:${blockBorder};border-radius:${escapeAttr(vStyle.radiusCss)};padding:${blockPad};box-shadow:${escapeAttr(vStyle.shadowCss)};color:${escapeAttr(vStyle.textColor)};overflow:${blockOverflow};position:relative;min-width:0;min-height:0;box-sizing:border-box;">${content}</div>`;
}

export function renderPublishedPageHTML(page: Page, pIdx: number, fallbackFormat: PageFormat, safeAccent: string, story?: Partial<StoryMap> | null, outputProfile: OutputProfile = 'web-interactive'): string {
  const isWeb = outputProfile === 'web-interactive', fmt = isWeb && story?.format === 'responsive' ? 'responsive' : (page.layout?.format || fallbackFormat || 'a4-portrait');
  const dims = getGridDimensions(fmt), pageStyle = resolveVisualStyle(story, page, null, outputProfile);
  const heroConfig = page.hero?.enabled ? page.hero : pIdx === 0 && story?.hero?.enabled ? story.hero : undefined;
  const hasTitle = (page.blocks || []).some((b) => b.type === 'title');
  const attachedNav = isWeb ? collectAttachedHeroNavBlocks(page.blocks || [], heroConfig) : [], attachedIds = new Set(attachedNav.map((n) => n.id));
  const skipTopHero = isWeb && isHeroMenuSlidesMode(story) && pIdx === 0 && Boolean(heroConfig?.enabled);
  const integratedNavHtml = !skipTopHero && attachedNav.length > 0 ? renderHeroIntegratedNavHtml(attachedNav, safeAccent, pageStyle, story, pIdx) : '';
  const heroHtml = !skipTopHero && heroConfig && !hasTitle ? renderPublishedHeroHTML(heroConfig, page.title || story?.title || '', story?.subtitle || '', story?.brand?.logo || '', outputProfile, `p${pIdx}`, undefined, integratedNavHtml) : '';
  const visibleBlocks = (page.blocks || []).filter((b) => !attachedIds.has(b.id) && !(skipTopHero && b.type === 'title' && clampInt(b.y, 0, 24, 0) === 0));
  const rowShift = isWeb && (skipTopHero || attachedIds.size > 0) && visibleBlocks.length > 0 ? Math.min(...visibleBlocks.map((b) => clampInt(b.y, 0, 24, 0))) : 0;
  const heroExt = isWeb && !skipTopHero ? getHeroExtraRows(page.blocks || [], heroConfig) : null;
  const blocksHtml = visibleBlocks.map((b) => renderPublishedBlockHTML(b, safeAccent, story, page, outputProfile, b.type === 'title' ? integratedNavHtml : '', rowShift, heroExt && heroExt.heroId === b.id ? heroExt.extraRows : 0)).join('\n');
  const safePageTitle = escapeAttr(page.title || `Page ${pIdx + 1}`);
  const pageInlineCss = isWeb
    ? `padding:clamp(14px, 2.2vw, 32px);background:${escapeAttr(pageStyle.pageBackground)};color:${escapeAttr(pageStyle.textColor)};font-family:${escapeAttr(pageStyle.bodyFont)},sans-serif;width:100%;min-height:${isHeroMenuSlidesMode(story) ? 'auto' : '100vh'};box-sizing:border-box;`
    : `display:flex;flex-direction:column;padding:${dims.marginMm}mm;background:${escapeAttr(pageStyle.pageBackground)};color:${escapeAttr(pageStyle.textColor)};font-family:${escapeAttr(pageStyle.bodyFont)},sans-serif;border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,0.18);margin:16px auto;aspect-ratio:${dims.aspectRatio};width:${fmt === 'screen-16-9' ? '1240px' : fmt === 'a4-landscape' ? '1180px' : fmt === 'a4-portrait' ? '740px' : '100%'};max-width:100%;box-sizing:border-box;`;

  return `<section class="doc-page ${pIdx === 0 ? 'active' : ''}" id="page-${pIdx}" data-page-index="${pIdx}" aria-label="${safePageTitle}" style="${pageInlineCss}">
    ${heroHtml ? `<div style="width:100%;margin-bottom:${dims.gapPx}px;">${heroHtml}</div>` : ''}
    <div class="page-grid" style="--grid-cols:${dims.cols};--grid-gap:${dims.gapPx}px;display:grid;grid-template-columns:repeat(${dims.cols}, minmax(0, 1fr));grid-template-rows:${isWeb ? 'none' : `repeat(${dims.rows}, minmax(0, 1fr))`};gap:${dims.gapPx}px;position:relative;width:100%;height:${isWeb ? 'auto' : '100%'};flex:${isWeb ? '0 0 auto' : '1'};box-sizing:border-box;">
      ${blocksHtml}
    </div>
  </section>`;
}

/**
 * StoryMap — Bandeau Page 0 (Hero persistant + Menu de boutons diapositive générés depuis les pages)
 */

import type { DocumentNavigationMode, StoryMap } from '../types/story';
import type { Page } from '../types/project';
import type { SharedThemeTokens } from '../types/theme';
import { sanitizeHTML } from './sanitize';
import { isDarkColor, resolveVisualStyle } from './themeResolver';
import { renderPublishedHeroHTML } from './heroRenderer';
import { collectAttachedHeroNavBlocks, renderHeroIntegratedNavHtml } from './heroNavBlocks';

export function getNavModeFromStory(story?: Partial<StoryMap> | null): DocumentNavigationMode {
  if (!story || story.mode === 'brochure') return 'scroll';
  return story.documentNavigation?.mode || 'scroll';
}

export function isHeroMenuSlidesMode(story?: Partial<StoryMap> | null): boolean {
  return getNavModeFromStory(story) === 'hero-menu-slides';
}

export function getHeroMenuStyles(
  story: Partial<StoryMap> | null | undefined,
  safeAccent: string,
  tokens: SharedThemeTokens
): string {
  const nav = story?.documentNavigation;
  const menuStyle = nav?.menuStyle || 'pills';
  const menuAlign = nav?.menuAlign === 'left' ? 'flex-start' : nav?.menuAlign === 'right' ? 'flex-end' : 'center';
  const sticky = nav?.stickyMenu !== false;
  const prim = tokens.primaryColor || safeAccent;
  const isDark = isDarkColor(tokens.pageBackground);
  const barBg = isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(255, 255, 255, 0.92)';
  const fg = tokens.textColor || (isDark ? '#f8fafc' : '#0f172a');
  const activeFg = isDarkColor(prim) ? '#ffffff' : '#0f172a';
  const btnRad = menuStyle === 'pills' ? '999px' : menuStyle === 'tabs' ? '6px 6px 0 0' : `${tokens.radiusPx ?? 8}px`;
  const borderRule = menuStyle === 'tabs' ? `border:none;border-bottom:2px solid transparent;` : `border:1px solid ${tokens.borderColor || 'rgba(148,163,184,0.28)'};`;
  const activeRule = menuStyle === 'tabs'
    ? `background:transparent;color:${prim};border-bottom-color:${prim};`
    : `background:${prim};color:${activeFg};border-color:${prim};box-shadow:0 2px 8px rgba(0,0,0,0.2);`;

  return `.hero-page0-shell{width:100%;display:flex;flex-direction:column;}
.hero-page0-shell .story-hero{margin-bottom:0 !important;border-radius:0 !important;}
.hero-nav-menu{${sticky ? 'position:sticky;top:0;z-index:40;' : ''}width:100%;display:flex;flex-wrap:wrap;justify-content:${menuAlign};align-items:center;gap:8px;padding:10px clamp(14px,2.2vw,32px);background:${barBg};backdrop-filter:blur(8px);border-bottom:1px solid ${tokens.borderColor || 'rgba(148,163,184,0.22)'};}
.hero-nav-btn{padding:7px 14px;border-radius:${btnRad};${borderRule}background:transparent;color:${fg};font-family:${tokens.bodyFont || 'inherit'},sans-serif;font-size:13px;font-weight:600;cursor:pointer;transition:all 0.18s ease;white-space:nowrap;}
.hero-nav-btn:hover{border-color:${prim};color:${prim};}
.hero-nav-btn[aria-current="page"]{${activeRule}}`;
}

export function renderPublishedHeroMenuHTML(
  story: Partial<StoryMap>,
  pages: Page[],
  safeAccent: string,
  tokens: SharedThemeTokens
): string {
  const firstHeroBlock = (pages[0]?.blocks || []).find((b) => b.type === 'title');
  const rawTitle = (firstHeroBlock?.data?.text as string) || story.hero?.title || story.title || '';
  const heroCfg = story.hero?.enabled
    ? story.hero
    : { enabled: true, mediaType: 'photo' as const, backgroundColor: tokens.primaryColor, veilColor: tokens.primaryColor, veilOpacity: 0.45, veilStyle: 'gradient' as const, contentAlign: 'center' as const, heightPreset: 'medium' as const };
  const attachedNav = collectAttachedHeroNavBlocks(pages[0]?.blocks || [], heroCfg);
  const vStyle = resolveVisualStyle(story, pages[0], null, 'web-interactive');
  const integratedHtml = renderHeroIntegratedNavHtml(attachedNav, safeAccent, vStyle, story);
  const heroHtml = renderPublishedHeroHTML(
    heroCfg, rawTitle, story.subtitle || '', story.brand?.logo || tokens.logo || '', 'web-interactive', 'page0', tokens.primaryColor || safeAccent, integratedHtml
  );
  const buttonsHtml = attachedNav.length > 0 ? '' : pages.map((p, idx) => {
    const label = sanitizeHTML(p.title || `Page ${idx + 1}`);
    return `<button type="button" class="hero-nav-btn" data-action="goto-page" data-page-idx="${idx}" aria-current="${idx === 0 ? 'page' : 'false'}">${label}</button>`;
  }).join('');
  const navMarkup = buttonsHtml ? `<nav class="hero-nav-menu" aria-label="Menu des diapositives">${buttonsHtml}</nav>` : '';

  return `<section class="hero-page0-shell" id="hero-page-0" aria-label="Accueil et navigation">${heroHtml}${navMarkup}</section>`;
}

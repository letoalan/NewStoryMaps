/**
 * StoryMap — Générateur d'export HTML autonome plein navigateur pour Pages Web (P4 / N2 / N3 / N4)
 */

import type { StoryMap } from '../types/story';
import type { PageFormat } from '../types/grid';
import { escapeAttr } from './sanitize';
import { renderPublishedPageHTML, sanitizePublishedStory } from './publishDocumentBlocks';
import { getDocumentViewerStyles } from './publishStyles';
import { getDocumentRuntimeScript } from './publishDocumentRuntime';
import { extractProjectThemeTokens } from './themeResolver';
import { getHeroMenuStyles, getNavModeFromStory, renderPublishedHeroMenuHTML } from './heroMenuNav';
import { optimizeStandaloneHTML } from './htmlOptimizer';

export function generateDocumentHTML(story: StoryMap): string {
  const tokens = extractProjectThemeTokens(story);
  const safeAccent = /^#[0-9a-f]{3,8}$/i.test(tokens.accentColor || '')
    ? tokens.accentColor
    : '#0b7fb0';
  const cleanStory = sanitizePublishedStory(story, safeAccent);
  const safeTitle = escapeAttr(cleanStory.title || 'Document StoryMap');
  const storyJson = JSON.stringify(cleanStory).replace(/</g, '\\u003c');

  const pages = cleanStory.pages && cleanStory.pages.length > 0 ? cleanStory.pages : [{
    id: 'p1', title: 'Page 1', layout: { format: 'responsive' as PageFormat, gridColumns: 6, gridRows: 8 }, blocks: [],
  }];
  const navCfg = cleanStory.documentNavigation || { mode: 'scroll', snapToPage: false, autoScrollIntervalSec: 8 };
  const navMode = getNavModeFromStory(cleanStory);
  const isHeroMenu = navMode === 'hero-menu-slides';
  const stageClass = navMode === 'button-only' ? 'fullscreen-flow button-nav-only' : isHeroMenu ? 'fullscreen-flow hero-menu-slides' : 'fullscreen-flow';

  const heroMenuHtml = isHeroMenu ? renderPublishedHeroMenuHTML(cleanStory, pages, safeAccent, tokens) : '';
  const extraCss = isHeroMenu ? getHeroMenuStyles(cleanStory, safeAccent, tokens) : '';
  const pagesHtml = pages.map((p, idx) => renderPublishedPageHTML(p, idx, story.format || 'responsive', safeAccent, cleanStory, 'web-interactive')).join('\n');
  const styles = getDocumentViewerStyles(safeAccent, tokens.pageBackground || '#ffffff', navMode, Boolean(navCfg.snapToPage), extraCss);
  const scriptContent = getDocumentRuntimeScript(pages.length, safeAccent, navCfg);

  const rawHtml = `<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="referrer" content="strict-origin-when-cross-origin">
    <title>${safeTitle}</title>
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.css">
    <script src="https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
    <style>${styles}</style>
</head>
<body>
    <main id="main-stage" class="${stageClass}" data-nav-mode="${escapeAttr(navMode)}">${heroMenuHtml}${pagesHtml}</main>
    <script id="storymap-data" type="application/json">${storyJson}</script>
    <script>${scriptContent}</script>
</body>
</html>`;
  return optimizeStandaloneHTML(rawHtml).html;
}

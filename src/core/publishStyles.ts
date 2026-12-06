/**
 * StoryMap — Styles CSS pour la publication autonome (Page Web plein écran responsive & Brochure PDF paramétrable)
 */

export function getDocumentViewerStyles(
  safeAccent: string,
  pageBg = '#ffffff',
  navMode: 'scroll' | 'auto-scroll' | 'button-only' | 'hero-menu-slides' = 'scroll',
  snapToPage = false,
  extraCss = ''
): string {
  const isSlideNav = navMode === 'button-only' || navMode === 'hero-menu-slides';
  const snapCss = snapToPage && !isSlideNav ? 'scroll-snap-type:y proximity;' : '';
  const snapPageCss = snapToPage && !isSlideNav ? 'scroll-snap-align:start;' : '';
  const navCss = navMode === 'button-only'
    ? 'main.button-nav-only .doc-page{display:none !important;} main.button-nav-only .doc-page.active{display:flex !important;}'
    : navMode === 'hero-menu-slides'
      ? 'main.hero-menu-slides .doc-page{display:none !important;min-height:auto !important;} main.hero-menu-slides .doc-page.active{display:flex !important;}'
      : 'main.fullscreen-flow .doc-page{display:flex !important;}';

  return `* { box-sizing: border-box; }
html { margin:0; padding:0; width:100%; min-height:100%; scroll-behavior:smooth; ${snapCss} }
body { margin:0; padding:0; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; background:${pageBg}; color:#f8fafc; min-height:100vh; width:100%; overflow-x:hidden; }
main.fullscreen-flow { width:100%; min-height:100vh; display:flex; flex-direction:column; align-items:stretch; padding:0; margin:0; gap:0; }
.doc-page { width:100%; min-height:auto; flex-direction:column; margin:0; box-sizing:border-box; ${snapPageCss} }
.page-grid { flex:0 0 auto; width:100%; display:grid; grid-template-columns:repeat(var(--grid-cols,6), minmax(0, 1fr)); grid-auto-rows:minmax(64px, auto); gap:var(--grid-gap,10px); }
${navCss}
.binding-pill { display:inline-flex; align-items:center; gap:3px; background:rgba(11,127,176,0.12); color:${safeAccent}; border:1px solid ${safeAccent}; padding:1px 7px; border-radius:999px; font-size:10px; font-weight:600; margin-bottom:4px; cursor:pointer; }
@media (max-width: 960px) {
  .doc-page { min-height:auto; padding:16px !important; }
  .page-grid { grid-template-columns:repeat(2, minmax(0, 1fr)) !important; grid-template-rows:none !important; grid-auto-rows:minmax(64px, auto); }
  .page-grid > .block { grid-column:span 2 / span 2 !important; grid-row:auto !important; min-height:fit-content; }
  .page-grid > .block[data-block-type="map"] { min-height:300px; }
  .page-grid > .block[data-block-type="image"], .page-grid > .block[data-block-type="gallery"] { min-height:220px; }
}
@media (max-width: 640px) {
  .doc-page { padding:12px !important; }
  .page-grid { grid-template-columns:minmax(0, 1fr) !important; }
  .page-grid > .block { grid-column:1 / -1 !important; }
}${extraCss ? `\n${extraCss}` : ''}`;
}

export function getBrochurePrintStyles(
  safeAccent: string,
  pageOrientation: string,
  dims: { physicalWidthMm: number; physicalHeightMm: number; marginMm: number; label?: string }
): string {
  const isDefaultA4 = (dims.physicalWidthMm === 210 && dims.physicalHeightMm === 297) || (dims.physicalWidthMm === 297 && dims.physicalHeightMm === 210);
  const pageSize = isDefaultA4 && (!dims.label || dims.label.startsWith('Format A4')) ? `A4 ${pageOrientation}` : `${dims.physicalWidthMm}mm ${dims.physicalHeightMm}mm`;
  return `@page { size: ${pageSize}; margin: 0; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin:0; padding:0; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; background:#334155; color:#0f172a; }
.print-toolbar { position:sticky; top:0; z-index:50; height:52px; background:#0f172a; color:#f8fafc; display:flex; align-items:center; justify-content:space-between; padding:0 20px; border-bottom:1px solid rgba(255,255,255,0.12); }
.btn-print { padding:7px 14px; background:${safeAccent}; color:#fff; border:none; border-radius:6px; font-weight:600; font-size:13px; cursor:pointer; }
.btn-print:disabled { opacity:0.4; cursor:not-allowed; background:#64748b; }
.sheets-container { display:flex; flex-direction:column; align-items:center; padding:24px; gap:24px; }
.brochure-sheet { width:${dims.physicalWidthMm}mm; height:${dims.physicalHeightMm}mm; padding:${dims.marginMm}mm; background:#ffffff; box-shadow:0 8px 28px rgba(0,0,0,0.35); display:flex; flex-direction:column; justify-content:space-between; overflow:hidden; page-break-after:always; break-after:page; }
.brochure-sheet:last-child { page-break-after:auto; break-after:auto; }
.sheet-header { display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid ${safeAccent}; padding-bottom:6px; margin-bottom:10px; }
.sheet-footer { display:flex; justify-content:space-between; align-items:center; border-top:1px solid #cbd5e1; padding-top:6px; margin-top:10px; font-size:10px; color:#475569; }
.binding-pill { display:inline-flex; align-items:center; gap:3px; background:#f0f9ff; color:${safeAccent}; border:1px solid ${safeAccent}; padding:1px 7px; border-radius:999px; font-size:10px; font-weight:700; margin-bottom:4px; }
@media print {
    body { background:#ffffff; }
    .no-print { display:none !important; }
    .sheets-container { padding:0; gap:0; }
    .brochure-sheet { box-shadow:none; margin:0; }
}`;
}

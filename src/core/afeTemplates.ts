/**
 * StoryMap — Générateur de templates modulaires HTML/CSS/JS conformes au dépôt AFE (<= 200 lignes par fichier)
 */

import type { StoryMap } from '../types/story';
import { extractProjectThemeTokens } from './themeResolver';
import { escapeAttr } from './sanitize';

export interface AfeSectionSummary {
  id: string;
  title: string;
}

export function buildAfeTokensCss(story: StoryMap): string {
  const tk = extractProjectThemeTokens(story);
  const bg = tk.pageBackground || '#ffffff';
  const surf = tk.surfaceBackground || '#f8fafc';
  const isDark = bg.toLowerCase().startsWith('#0') || bg.toLowerCase().startsWith('#1');
  const txt = tk.textColor || (isDark ? '#f8fafc' : '#1e293b');
  return [
    '/* Variables CSS issues de la charte graphique StoryMap / AFE */',
    ':root {',
    `  --color-primary: ${tk.primaryColor || '#327845'};`,
    `  --color-secondary: ${tk.secondaryColor || '#8C5C32'};`,
    `  --color-accent: ${tk.accentColor || tk.primaryColor || '#0b7fb0'};`,
    `  --color-text: ${txt};`,
    `  --color-bg: ${bg};`,
    `  --color-surface: ${surf};`,
    `  --color-border: ${isDark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.12)'};`,
    `  --font-heading: ${tk.headingFont || 'system-ui'}, Georgia, serif;`,
    `  --font-body: ${tk.bodyFont || 'system-ui'}, -apple-system, sans-serif;`,
    `  --radius: ${tk.radiusPx || 12}px;`,
    '  --spacing: 24px;',
    '}',
    '* { box-sizing: border-box; }',
    'html, body { margin: 0; padding: 0; background: var(--color-bg); color: var(--color-text); font-family: var(--font-body); line-height: 1.6; }',
  ].join('\n');
}

export function buildAfeLayoutCss(): string {
  return [
    '/* Mise en page sémantique : barre supérieure, bannière hero opaque, conteneur et pied de page */',
    '.topbar { position: sticky; top: 0; z-index: 40; background: var(--color-surface); border-bottom: 1px solid var(--color-border); backdrop-filter: blur(8px); }',
    '.topbar-inner { max-width: 1180px; margin: 0 auto; padding: 10px 20px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }',
    '.logo-cartouche { display: inline-flex; align-items: center; gap: 10px; text-decoration: none; color: inherit; }',
    '.logo-cartouche img { max-height: 38px; border-radius: 6px; }',
    '.logo-title { display: block; font-family: var(--font-heading); font-weight: 700; font-size: 16px; }',
    '.logo-sub { display: block; font-size: 11px; opacity: .78; }',
    '.nav-buttons { display: flex; flex-wrap: wrap; gap: 6px; }',
    '.nav-btn { padding: 6px 12px; border-radius: 999px; border: 1px solid var(--color-border); background: transparent; color: var(--color-text); font-size: 12.5px; font-weight: 600; cursor: pointer; }',
    '.nav-btn.is-active { background: var(--color-primary); color: #fff; border-color: var(--color-primary); }',
    '.hero-banner { position: relative; min-height: 260px; display: flex; align-items: center; padding: 36px 20px; overflow: hidden; background: var(--color-primary); }',
    '.hero-bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }',
    '.hero-scrim { position: absolute; inset: 0; background: linear-gradient(120deg, rgba(15,23,42,.65), rgba(15,23,42,.25)); }',
    '.hero-content-wrap { position: relative; z-index: 2; max-width: 1180px; margin: 0 auto; width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 20px; }',
    '.hero-card { background: var(--color-surface); color: var(--color-text); padding: 22px 26px; border-radius: var(--radius); max-width: 660px; box-shadow: 0 14px 30px rgba(0,0,0,.22); }',
    '.hero-card h1 { margin: 4px 0 8px; font-family: var(--font-heading); font-size: 26px; }',
    '.container { max-width: 1180px; margin: 24px auto; padding: 0 20px; }',
    '.site-footer { margin-top: 40px; padding: 22px 20px; background: #0f172a; color: #e2e8f0; font-size: 12.5px; }',
    '.footer-inner { max-width: 1180px; margin: 0 auto; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; }',
  ].join('\n');
}

export function buildAfeComponentsCss(): string {
  return [
    '/* Composants : sections éditoriales, encadrés, tableaux, galerie, carte et lightbox */',
    '.tab-panel { display: none; margin-bottom: 24px; }',
    '.tab-panel.is-visible { display: block; }',
    '.article-section { background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius); padding: 22px; margin-bottom: 20px; }',
    '.section-badge { display: inline-block; padding: 2px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; background: var(--color-accent); color: #fff; margin-bottom: 6px; }',
    '.callout-box { padding: 12px 16px; border-left: 4px solid var(--color-accent); background: rgba(148,163,184,.12); border-radius: 6px; margin: 12px 0; }',
    '.afe-table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 13px; }',
    '.afe-table th, .afe-table td { border: 1px solid var(--color-border); padding: 7px 10px; text-align: left; }',
    '.gallery-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 14px; margin-top: 12px; }',
    '.photo-figure { margin: 0; border-radius: 8px; overflow: hidden; border: 1px solid var(--color-border); background: var(--color-bg); cursor: pointer; }',
    '.photo-figure img { width: 100%; height: 160px; object-fit: cover; display: block; }',
    '.photo-figure figcaption { padding: 6px 10px; font-size: 11.5px; opacity: .85; }',
    '.map-canvas { width: 100%; height: 380px; border-radius: var(--radius); border: 1px solid var(--color-border); overflow: hidden; }',
    '.lightbox { display: none; position: fixed; inset: 0; z-index: 90; background: rgba(0,0,0,.82); place-items: center; padding: 20px; }',
    '.lightbox.is-open { display: grid; }',
    '.lightbox-dialog { max-width: 92vw; max-height: 90vh; background: var(--color-surface); border-radius: var(--radius); overflow: hidden; }',
    '.lightbox-dialog img { max-width: 88vw; max-height: 75vh; display: block; object-fit: contain; }',
    '.lightbox-bar { display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; }',
  ].join('\n');
}

export function buildAfeIndexHtml(params: {
  title: string; subtitle: string; author: string; sections: AfeSectionSummary[];
  dataFiles: string[]; hasMap: boolean; hasGallery: boolean; heroPath?: string; logoPath?: string;
}): string {
  const { title, subtitle, author, sections, dataFiles, hasMap, hasGallery, heroPath, logoPath } = params;
  const nav = [
    '<button type="button" class="nav-btn is-active" data-tab="all" aria-pressed="true">Tout afficher</button>',
    ...sections.map((s, i) => `<button type="button" class="nav-btn" data-tab="${escapeAttr(s.id)}" aria-pressed="false">${i + 1}. ${escapeAttr(s.title)}</button>`),
    ...(hasMap || hasGallery ? [`<button type="button" class="nav-btn" data-tab="carte-galerie" aria-pressed="false">${hasMap ? 'Carte &amp; Galerie' : 'Galerie photo'}</button>`] : []),
  ].join('\n      ');

  return [
    '<!DOCTYPE html>',
    '<!-- Squelette modulaire AFE généré par NewStoryMaps (<= 200 lignes) -->',
    '<html lang="fr">',
    '<head>',
    '  <meta charset="UTF-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1.0">',
    `  <title>${escapeAttr(title)}</title>`,
    hasMap ? '  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.css">' : '',
    '  <link rel="stylesheet" href="css/tokens.css">',
    '  <link rel="stylesheet" href="css/layout.css">',
    '  <link rel="stylesheet" href="css/components.css">',
    '</head>',
    '<body>',
    '  <header id="accueil">',
    '    <div class="topbar"><div class="topbar-inner">',
    '      <a href="#accueil" class="logo-cartouche" data-tab="all">',
    logoPath ? `        <img src="${escapeAttr(logoPath)}" alt="Logo ${escapeAttr(title)}">` : '',
    `        <span><span class="logo-title">${escapeAttr(title)}</span><span class="logo-sub">${escapeAttr(subtitle)}</span></span>`,
    '      </a>',
    `      <nav class="nav-buttons" aria-label="Navigation principale">\n      ${nav}\n      </nav>`,
    '    </div></div>',
    '    <div class="hero-banner">',
    heroPath ? `      <img class="hero-bg" src="${escapeAttr(heroPath)}" alt="${escapeAttr(title)}">` : '',
    '      <div class="hero-scrim" aria-hidden="true"></div>',
    '      <div class="hero-content-wrap"><div class="hero-card">',
    `        <h1>${escapeAttr(title)}</h1>`,
    subtitle ? `        <p style="margin:0;">${escapeAttr(subtitle)}</p>` : '',
    '      </div></div>',
    '    </div>',
    '  </header>',
    '  <main class="container" id="contenu">',
    '    <div id="articles-mount"></div>',
    (hasMap || hasGallery) ? `    <section class="tab-panel is-visible" id="carte-galerie" data-panel="carte-galerie"><div class="article-section"><h2>${hasMap ? 'Carte &amp; Galerie' : 'Galerie photographique'}</h2>${hasMap ? '<div id="site-map" class="map-canvas" role="region" aria-label="Carte interactive"></div>' : ''}${hasGallery ? '<div class="gallery-grid" id="gallery-grid"></div>' : ''}</div></section>` : '',
    '  </main>',
    `  <footer class="site-footer"><div class="footer-inner"><span><strong>${escapeAttr(title)}</strong>${author ? ` · ${escapeAttr(author)}` : ''}</span><a href="#accueil" style="color:#93c5fd;">Haut de page</a></div></footer>`,
    '  <div class="lightbox" id="lightbox" role="dialog" aria-modal="true"><div class="lightbox-dialog"><img id="lightbox-img" src="" alt=""><div class="lightbox-bar"><span id="lightbox-caption"></span><button type="button" class="nav-btn" id="lightbox-close">Fermer</button></div></div></div>',
    hasMap ? '  <script src="https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>' : '',
    ...dataFiles.map((f) => `  <script src="${escapeAttr(f)}"></script>`),
    '  <script src="js/render.js"></script>',
    '  <script src="js/app.js"></script>',
    '</body>',
    '</html>',
  ].filter(Boolean).join('\n');
}

export function buildAfeRenderJs(): string {
  return [
    '/* Rendu DOM modulaire et sécurisé des sections, blocs WYSIWYG et galerie (<= 200 lignes) */',
    '(function(){',
    '  function renderBlock(b){',
    '    var w=document.createElement("div");',
    '    if(b.kind==="heading"){var h=document.createElement("h3");h.innerHTML=b.html||"";w.appendChild(h);}',
    '    else if(b.kind==="callout"){w.className="callout-box";w.innerHTML=b.html||"";}',
    '    else if(b.kind==="table"){var t=document.createElement("table");t.className="afe-table";if(b.headers&&b.headers.length){var tr=document.createElement("tr");b.headers.forEach(function(c){var th=document.createElement("th");th.innerHTML=c;tr.appendChild(th);});t.appendChild(tr);}(b.rows||[]).forEach(function(r){var tr=document.createElement("tr");r.forEach(function(c){var td=document.createElement("td");td.innerHTML=c;tr.appendChild(td);});t.appendChild(tr);});w.appendChild(t);}',
    '    else if(b.kind==="image"){var p=window.SITE_PHOTO_MAP[b.photoId];if(p){var fig=document.createElement("figure");fig.className="photo-figure";fig.setAttribute("data-lb-src",p.src);fig.setAttribute("data-lb-cap",b.caption||p.caption||"");var img=document.createElement("img");img.src=p.src;img.alt=b.alt||b.caption||"";img.loading="lazy";fig.appendChild(img);if(b.caption){var fc=document.createElement("figcaption");fc.innerHTML=b.caption;fig.appendChild(fc);}w.appendChild(fig);}}',
    '    else{w.innerHTML=b.html||"";}',
    '    return w;',
    '  }',
    '  window.renderAfeSite=function(){',
    '    var mount=document.getElementById("articles-mount"); if(mount){mount.innerHTML="";(window.SITE_ARTICLES||[]).forEach(function(a,idx){var sec=document.createElement("section");sec.className="tab-panel is-visible";sec.id=a.id;sec.setAttribute("data-panel",a.id);var card=document.createElement("article");card.className="article-section";var bd=document.createElement("span");bd.className="section-badge";bd.textContent="Section "+(idx+1);var h2=document.createElement("h2");h2.textContent=a.title;card.appendChild(bd);card.appendChild(h2);(a.blocks||[]).forEach(function(b){card.appendChild(renderBlock(b));});sec.appendChild(card);mount.appendChild(sec);});}',
    '    var gal=document.getElementById("gallery-grid"); if(gal){gal.innerHTML="";(window.SITE_GALLERY||[]).forEach(function(p){var fig=document.createElement("figure");fig.className="photo-figure";fig.setAttribute("data-lb-src",p.src);fig.setAttribute("data-lb-cap",p.caption||p.name||"");var img=document.createElement("img");img.src=p.src;img.alt=p.caption||p.name||"";img.loading="lazy";fig.appendChild(img);if(p.caption){var fc=document.createElement("figcaption");fc.textContent=p.caption;fig.appendChild(fc);}gal.appendChild(fig);});}',
    '  };',
    '})();',
  ].join('\n');
}

export function buildAfeAppJs(accentColor: string): string {
  return [
    '/* Contrôleur navigation par onglets, carte MapLibre / repli SVG et lightbox (<= 200 lignes) */',
    '(function(){',
    '  function setTab(id){',
    '    document.querySelectorAll(".nav-btn[data-tab]").forEach(function(b){var on=b.getAttribute("data-tab")===id;b.classList.toggle("is-active",on);b.setAttribute("aria-pressed",String(on));});',
    '    document.querySelectorAll(".tab-panel").forEach(function(p){var show=id==="all"||p.getAttribute("data-panel")===id;p.classList.toggle("is-visible",show);});',
    '  }',
    '  function initMap(){',
    '    var el=document.getElementById("site-map"); if(!el) return; var pts=window.SITE_MAP_POINTS||[];',
    '    if(typeof maplibregl==="undefined"||!pts.length){el.innerHTML="<div style=\\"display:grid;place-items:center;height:100%;opacity:.75;\\">Carte SVG/Hors-ligne ("+pts.length+" point(s))</div>";return;}',
    `    try{var map=new maplibregl.Map({container:el,style:"https://basemaps.cartocdn.com/gl/positron-gl-style/style.json",center:pts[0].coords,zoom:pts[0].zoom||11});pts.forEach(function(p){new maplibregl.Marker({color:${JSON.stringify(accentColor)}}).setLngLat(p.coords).setPopup(new maplibregl.Popup().setText(p.title||"Point")).addTo(map);});}catch(_){el.textContent="Carte indisponible hors-ligne";}`,
    '  }',
    '  function initLightbox(){',
    '    var lb=document.getElementById("lightbox"),img=document.getElementById("lightbox-img"),cap=document.getElementById("lightbox-caption"),cls=document.getElementById("lightbox-close");',
    '    document.addEventListener("click",function(e){var t=e.target.closest("[data-tab]");if(t){setTab(t.getAttribute("data-tab"));return;}var f=e.target.closest(".photo-figure");if(f&&lb){img.src=f.getAttribute("data-lb-src")||"";cap.textContent=f.getAttribute("data-lb-cap")||"";lb.classList.add("is-open");}});',
    '    if(cls)cls.onclick=function(){lb.classList.remove("is-open");};if(lb)lb.onclick=function(e){if(e.target===lb)lb.classList.remove("is-open");};',
    '  }',
    '  document.addEventListener("DOMContentLoaded",function(){if(window.renderAfeSite)window.renderAfeSite();initMap();initLightbox();setTab("all");});',
    '})();',
  ].join('\n');
}

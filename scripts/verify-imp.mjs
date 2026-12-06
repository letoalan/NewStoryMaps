/**
 * StoryMap — Vérification imp.md : Hero transparent + logo détouré, HTML plein navigateur & PDF paramétrable
 */

import assert from 'node:assert/strict';
import { cutoutOpaqueBackgroundFromRgba } from '../src/core/logoCutout.ts';
import { HERO_LOGO_ANCHORS, resolveHeroLogoPlacement, resetHeroLogoPlacementPatch } from '../src/core/heroCartouche.ts';
import { generateDocumentHTML } from '../src/core/publishDocument.ts';
import { generateBrochurePrintHTML } from '../src/core/publishBrochure.ts';
import { resolveBrochureDimensions } from '../src/core/pdfPageFormats.ts';
import { createNewStory } from '../src/core/defaults.ts';
import { parseStoryJSON } from '../src/core/io.ts';
import { extractStoryFromHTML } from '../src/core/publish.ts';
import { formatExternalCitationHtml, mergeHeroCredits } from '../src/core/mediaCitation.ts';
import { shrinkBlockFromDirection } from '../src/core/grid.ts';

console.log('=== VÉRIFICATION IMP.MD : HERO TRANSPARENT, PLEIN ÉCRAN & PDF PARAMÉTRABLE ===\n');

// 1. Détourage automatique d'un logo sur fond noir opaque (10x10 avec motif central 4x4 vert)
{
  const w = 10, h = 10, buf = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const isCenter = x >= 3 && x <= 6 && y >= 3 && y <= 6;
      buf[i] = isCenter ? 50 : 0; buf[i + 1] = isCenter ? 140 : 0; buf[i + 2] = isCenter ? 70 : 0; buf[i + 3] = 255;
    }
  }
  const res = cutoutOpaqueBackgroundFromRgba(buf, w, h);
  assert.equal(res.changed, true, 'Le fond opaque noir doit être détouré');
  assert.equal(buf[3], 0, 'Pixel de coin rendu transparent (alpha = 0)');
  assert.equal(buf[(4 * w + 4) * 4 + 3], 255, 'Le motif central reste opaque');
  assert.deepEqual({ minX: res.minX, minY: res.minY, maxX: res.maxX, maxY: res.maxY }, { minX: 3, minY: 3, maxX: 6, maxY: 6 }, 'Boîte englobante resserrée');
  console.log('1. Détourage automatique flood-fill & trim PNG : OK.');
}

// 2. Placement libre et taille bornée du logo dans le Hero transparent
{
  const lpClamp = resolveHeroLogoPlacement({ enabled: true, mediaType: 'photo', logoPlacement: 'custom', logoPosXPct: 140, logoPosYPct: -10, logoSizePx: 400 }, false);
  assert.equal(lpClamp.xPct, 100, 'Position X bornée dans le conteneur');
  assert.equal(lpClamp.yPct, 0, 'Position Y bornée dans le conteneur');
  assert.equal(lpClamp.sizePx, 180, 'Taille bornée à 180px max');
  assert.equal(lpClamp.maxHeightCss, '180px', 'Hauteur CSS directe sans calcul relatif ambigu');
  console.log('2. Placement libre et taille bornée du logo Hero : OK.');
}

// 3. Export HTML plein navigateur sans interface externe + bouton navigation + responsive
{
  const doc = createNewStory('Site Plein Écran');
  doc.mode = 'rich-document';
  doc.format = 'responsive';
  doc.documentNavigation = { mode: 'button-only' };
  doc.hero = { enabled: true, mediaType: 'photo', logoUrl: 'data:image/png;base64,AAA', logoPlacement: 'bottom-right', logoSizePx: 64 };
  doc.pages = [
    { id: 'p1', title: 'Accueil', layout: { format: 'responsive', gridColumns: 6, gridRows: 8 }, blocks: [
      { id: 't1', type: 'title', x: 0, y: 0, w: 6, h: 1, data: { text: 'Titre Plein Écran', level: 1 } },
      { id: 'b1', type: 'button', x: 0, y: 1, w: 2, h: 1, data: { label: 'Suivant', triggerType: 'page', targetPageAction: 'next' } },
    ] },
    { id: 'p2', title: 'Suite', layout: { format: 'responsive', gridColumns: 6, gridRows: 8 }, blocks: [
      { id: 'tx2', type: 'text', x: 0, y: 0, w: 6, h: 2, data: { text: 'Page 2 responsive' } },
    ] },
  ];
  const html = generateDocumentHTML(doc);
  assert.ok(!html.includes('id="toc-drawer"') && !html.includes('<header>') && !html.includes('<footer'), 'Aucune barre externe dans le HTML généré');
  assert.ok(html.includes('button-nav-only') && html.includes('data-page-idx="next"'), 'Navigation par bouton paramétré prise en charge');
  assert.ok(html.includes('class="hero-logo-bounds"') && html.includes('left:100%;top:100%') && html.includes('height:64px'), 'Logo positionné librement et borné');
  assert.ok(html.includes('@media (max-width: 640px)') && html.includes('width:100%;min-height:100vh'), 'Document responsive plein écran');
  console.log('3. Export HTML plein écran sans chrome, responsive & navigation bouton : OK.');
}

// 4. Brochure PDF à dimensions paramétrables (A3 paysage & personnalisé mm)
{
  const dimsCustom = resolveBrochureDimensions({ preset: 'custom', orientation: 'landscape', customWidthMm: 250, customHeightMm: 350, marginMm: 12 });
  assert.equal(dimsCustom.physicalWidthMm, 350);
  assert.equal(dimsCustom.physicalHeightMm, 250);

  const broch = createNewStory('Brochure A3');
  broch.mode = 'brochure';
  broch.pdfPageConfig = { preset: 'a3', orientation: 'landscape', marginMm: 18 };
  broch.pages = [{ id: 'p1', title: 'Vue A3', layout: { format: 'a4-landscape', gridColumns: 8, gridRows: 6 }, blocks: [
    { id: 'tx', type: 'text', x: 0, y: 0, w: 4, h: 2, data: { text: 'Contenu PDF' } },
  ] }];
  const printHtml = generateBrochurePrintHTML(broch);
  assert.ok(printHtml.includes('@page{size:420mm 297mm;margin:0}') || printHtml.includes('@page { size: 420mm 297mm; margin: 0; }'), '@page PDF dimensionné en A3 Paysage');
  assert.ok(printHtml.includes('420×297 mm'), 'Dimensions affichées dynamiquement dans la barre PDF');
  console.log('4. Brochure PDF dimensions paramétrables (A3 / Personnalisé mm) : OK.');
}

// 5. Rétrocompatibilité JSON des sauvegardes utilisateur & réinitialisation logo
{
  assert.equal(HERO_LOGO_ANCHORS.length, 9, 'Les 9 ancres rapides sont définies');
  const reset = resetHeroLogoPlacementPatch();
  assert.equal(reset.logoPlacement, undefined);
  assert.equal(reset.logoSizePx, undefined);

  const legacySaveJson = JSON.stringify({
    id: 'old-save-1', version: '2.0.0', title: 'Ancien Projet', created: 1700000000000, modified: 1700000000000,
    mode: 'rich-document', format: 'a4-portrait',
    hero: { enabled: true, mediaType: 'photo', logoUrl: 'https://example.com/logo.png', align: 'right' },
    appearance: { theme: 'light', font: 'Inter', accentColor: '#327845', panelPosition: 'left', showProgress: true },
    mapStyle: 'positron', layers: [], steps: [],
    pages: [{ id: 'p1', title: 'P1', layout: { format: 'a4-portrait', gridColumns: 6, gridRows: 8 }, blocks: [
      { id: 't1', type: 'title', x: 0, y: 0, w: 6, h: 1, data: { text: 'Ancien Titre', level: 1 } },
      { id: 'tbl1', type: 'table', x: 0, y: 1, w: 3, h: 2, data: { rows: [['Indicateur', 'Valeur'], ['A', '1']] } },
    ] }],
  });
  const imported = parseStoryJSON(legacySaveJson);
  assert.equal(imported.hero?.logoPlacement, undefined, 'Les anciens champs restent non mutés à l’import');
  const legacyLogoLayout = resolveHeroLogoPlacement(imported.hero, false);
  assert.equal(legacyLogoLayout.xPct, 100, 'Alignement historique Hero (right) respecté');
  const webHtml = generateDocumentHTML(imported);
  assert.ok(webHtml.includes('Ancien Titre') && webHtml.includes('https://example.com/logo.png'));
  const pdfHtml = generateBrochurePrintHTML(imported);
  assert.ok(pdfHtml.includes('@page { size: A4 portrait; margin: 0; }'), 'Ancienne brochure sans pdfPageConfig reste en A4');
  console.log('5. Rétrocompatibilité sauvegardes JSON & réinitialisation outil Logo : OK.');
}

// 6. Citation de ressources externes (Logo, Vidéo, Photo via lien web) + compatibilité ascendante
{
  assert.equal(mergeHeroCredits('© Vidéo Drone', '© Studio Glane'), '© Vidéo Drone · Logo : © Studio Glane');
  const citeSafe = formatExternalCitationHtml({ credit: '© Wikimedia', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Test.jpg' });
  assert.ok(citeSafe.includes('href="https://commons.wikimedia.org/wiki/File:Test.jpg"') && citeSafe.includes('© Wikimedia'));
  const citeXss = formatExternalCitationHtml({ credit: 'Source', sourceUrl: 'javascript:alert(1)' });
  assert.ok(!citeXss.includes('javascript:'), 'Lien citation javascript neutralisé');

  const citedDoc = createNewStory('Citations Externes');
  citedDoc.mode = 'rich-document';
  citedDoc.hero = { enabled: true, mediaType: 'video', mediaUrl: 'https://cdn.example.com/clip.mp4', posterUrl: 'https://cdn.example.com/poster.jpg', credit: '© Vidéo Externe', logoUrl: 'https://cdn.example.com/logo.png', logoCredit: '© Charte Externe' };
  citedDoc.pages = [{ id: 'p1', title: 'P1', layout: { format: 'responsive', gridColumns: 6, gridRows: 8 }, blocks: [
    { id: 't1', type: 'title', x: 0, y: 0, w: 6, h: 1, data: { text: 'Titre', level: 1 } },
    { id: 'img1', type: 'image', x: 0, y: 1, w: 3, h: 2, data: { url: 'https://cdn.example.com/photo.jpg', caption: 'Vallée', credit: '© Photo Web', sourceUrl: 'https://example.com/photo-page' } },
  ] }];
  const citedHtml = generateDocumentHTML(citedDoc);
  assert.ok(citedHtml.includes('© Vidéo Externe · Logo : © Charte Externe'), 'Citations Hero média + logo rendues');
  assert.ok(citedHtml.includes('© Photo Web') && citedHtml.includes('https://example.com/photo-page'), 'Citation et lien source du bloc photo rendus');
  const reimported = extractStoryFromHTML(citedHtml);
  assert.equal(reimported.hero?.logoCredit, '© Charte Externe');
  assert.equal(reimported.pages?.[0]?.blocks?.[1]?.data?.credit, '© Photo Web');
  assert.equal(reimported.pages?.[0]?.blocks?.[1]?.data?.sourceUrl, 'https://example.com/photo-page');
  console.log('6. Citations ressources externes (Logo, Photo, Vidéo) & aller-retour : OK.');
}

// 7. Réduction directionnelle de bloc (haut, bas, gauche, droite) & responsivité multi-pages
{
  const baseBlock = [{ id: 'b1', type: 'text', x: 1, y: 1, w: 4, h: 2, data: { text: 'Test' } }];
  const sLeft = shrinkBlockFromDirection(baseBlock, 'b1', 'left');
  assert.ok(sLeft.success && sLeft.blocks[0].x === 1 && sLeft.blocks[0].w === 3, 'Réduire à gauche diminue w sans bouger x');
  const sRight = shrinkBlockFromDirection(baseBlock, 'b1', 'right');
  assert.ok(sRight.success && sRight.blocks[0].x === 2 && sRight.blocks[0].w === 3, 'Réduire vers droite décale x et diminue w');
  const sUp = shrinkBlockFromDirection(baseBlock, 'b1', 'up');
  assert.ok(sUp.success && sUp.blocks[0].y === 1 && sUp.blocks[0].h === 1, 'Remonter bord bas diminue h sans bouger y');
  const sDown = shrinkBlockFromDirection(baseBlock, 'b1', 'down');
  assert.ok(sDown.success && sDown.blocks[0].y === 2 && sDown.blocks[0].h === 1, 'Descendre bord haut décale y et diminue h');

  const multiDoc = createNewStory('Multi Pages Responsive');
  multiDoc.mode = 'rich-document'; multiDoc.format = 'responsive';
  multiDoc.pages = [
    { id: 'p1', title: 'P1', layout: { format: 'responsive', gridColumns: 4, gridRows: 8 }, blocks: [{ id: 'a', type: 'text', x: 0, y: 0, w: 4, h: 1, data: { text: 'Page 1' } }] },
    { id: 'p2', title: 'P2', layout: { format: 'a4-portrait', gridColumns: 6, gridRows: 8 }, blocks: [{ id: 'b', type: 'text', x: 0, y: 0, w: 2, h: 2, data: { text: 'Page 2' } }] },
  ];
  const mHtml = generateDocumentHTML(multiDoc);
  const gridColsMatches = mHtml.match(/--grid-cols:4;/g) || [];
  assert.equal(gridColsMatches.length, 2, 'Toutes les pages héritent du mode responsive (4 cols)');
  console.log('7. Réduction directionnelle (←/→/↑/↓) & responsivité multi-pages : OK.');
}

// 8. Format Page 0 (Hero + Menu diapositive) vs Scroll continu & rétrocompatibilité
{
  const slideDoc = createNewStory('Site Menu Diapo');
  slideDoc.mode = 'rich-document'; slideDoc.format = 'responsive';
  slideDoc.hero = { enabled: true, mediaType: 'image', mediaUrl: 'https://example.com/hero.jpg', title: 'Grand Hero Page 0' };
  slideDoc.documentNavigation = { mode: 'hero-menu-slides', menuStyle: 'tabs', menuAlign: 'left', stickyMenu: false };
  slideDoc.pages = [
    { id: 'p1', title: 'Accueil', layout: { format: 'responsive', gridColumns: 4, gridRows: 8 }, blocks: [{ id: 't1', type: 'title', x: 0, y: 0, w: 4, h: 1, data: { text: 'Hero dup', level: 1 } }, { id: 'b1', type: 'text', x: 0, y: 1, w: 4, h: 2, data: { text: 'Contenu 1' } }] },
    { id: 'p2', title: 'Carte', layout: { format: 'responsive', gridColumns: 4, gridRows: 8 }, blocks: [{ id: 'b2', type: 'text', x: 0, y: 0, w: 4, h: 2, data: { text: 'Contenu 2' } }] },
  ];
  const slideHtml = generateDocumentHTML(slideDoc);
  assert.ok(slideHtml.includes('id="hero-page-0"') && slideHtml.includes('class="hero-nav-menu"'), 'Hero Page 0 et menu générés');
  assert.ok(slideHtml.includes('data-page-idx="0"') && slideHtml.includes('Accueil') && slideHtml.includes('data-page-idx="1"') && slideHtml.includes('Carte'), 'Boutons menu liés aux index de pages sans décalage');
  const p0Section = slideHtml.split('id="page-1"')[0].split('id="page-0"')[1] || '';
  assert.ok(!p0Section.includes('id="block-t1"') && p0Section.includes('Contenu 1'), 'Hero non dupliqué dans Page 1 en mode Page 0');
  const roundtrip = extractStoryFromHTML(slideHtml);
  assert.equal(roundtrip.documentNavigation?.mode, 'hero-menu-slides');
  assert.equal(roundtrip.pages?.length, 2, 'Nombre de pages et index 0..N strictement préservés');
  console.log('8. Format Page 0 (Hero + Menu diapositive) & rétrocompatibilité : OK.');
}

console.log('\n✅ TOUTES LES VÉRIFICATIONS IMP.MD SONT VALIDÉES !');

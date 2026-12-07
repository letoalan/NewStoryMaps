/**
 * Script de vérification automatisée — WYSIWYG intégral, Grille StoryMap Mode 1 & Optimiseur AFE
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createNewStory, createNewStep } from '../src/core/defaults.ts';
import { performAddStep } from '../src/context/stepOperations.ts';
import { parseCSVToSteps } from '../src/core/csvParser.ts';
import { resolveStepBlocks, STEP_BLOCK_CATALOG } from '../src/core/stepBlocks.ts';
import { generateStandaloneHTML, extractStoryFromHTML } from '../src/core/publish.ts';
import { generateDocumentHTML } from '../src/core/publishDocument.ts';
import { analyzeStoryForOptimization, optimizeStandaloneHTML, cleanStoryBoilerplate } from '../src/core/htmlOptimizer.ts';
import { buildAfeStaticSiteBundle } from '../src/core/afeBundleBuilder.ts';
import { runWebAudit, applyWebImprovements } from '../src/core/webFinalizer.ts';
import { runBrochurePdfAudit, applyBrochurePdfImprovements } from '../src/core/brochureFinalizer.ts';

console.log('=== VÉRIFICATION WYSIWYG, GRILLE STORYMAP & OPTIMISEUR AFE ===\n');

// 1. Vérification WYSIWYG sur tous les blocs textuels (Documents & Brochures)
console.log('1. Test WYSIWYG et sérialisation HTML riche (titres, tableaux, hero, légendes)...');
{
  const files = [
    'src/components/document/WysiwygText.tsx',
    'src/components/document/WysiwygToolbar.tsx',
    'src/components/document/blocks/TextBlock.tsx',
    'src/components/document/blocks/TableBlock.tsx',
    'src/components/document/blocks/MediaBlock.tsx',
    'src/components/document/HeroSection.tsx',
    'src/components/dialogs/BlockInspectorModal.tsx',
  ];
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    assert.ok(src.includes('Wysiwyg'), `${f} doit intégrer le composant/barre WYSIWYG`);
  }

  const doc = createNewStory('Test WYSIWYG');
  doc.mode = 'rich-document';
  doc.hero = { enabled: true, mediaType: 'photo', title: '<b>Titre Hero</b>', subtitle: '<i>Sous-titre <u>riche</u></i>' };
  doc.pages = [{
    id: 'p1', title: 'Page 1',
    layout: { format: 'a4-portrait', gridColumns: 6, gridRows: 8 },
    blocks: [
      { id: 'b1', type: 'text', x: 0, y: 0, w: 3, h: 2, data: { text: '<h1>Section</h1><p>Texte <b>gras</b> et <span style="color:#dc2626">rouge</span></p>' } },
      { id: 'b2', type: 'table', x: 3, y: 0, w: 3, h: 2, data: { headers: ['<b>Indicateur</b>', 'Valeur'], rows: [['<i>Glane</i>', '<u>95%</u>']] } },
      { id: 'b3', type: 'image', x: 0, y: 2, w: 3, h: 2, data: { url: 'https://example.com/a.jpg', caption: 'Photo <em>légendée</em>' } },
    ],
  }];
  const html = generateDocumentHTML(doc);
  assert.ok(html.includes('<h1>Section</h1>'), 'Le HTML H1 interne au bloc texte doit être préservé');
  assert.ok(html.includes('<b>Indicateur</b>') && html.includes('<i>Glane</i>'), 'Les cellules WYSIWYG de tableau doivent être rendues');
  assert.ok(html.includes('Sous-titre <u>riche</u>'), 'Le sous-titre WYSIWYG du Hero doit être rendu');
  assert.ok(html.includes('<figcaption') && html.includes('Photo <em>légendée</em>'), 'La légende média WYSIWYG doit être rendue');
  console.log('   -> WYSIWYG intégral et publication HTML riche : OK.');
}

// 2. Éditeur par bloc StoryMap (Mode 1) : grille vierge + migration auto + titre fixe
console.log('2. Test grille vierge StoryMap Mode 1, migration historique/CSV et panneau...');
{
  const st = createNewStory('Circuit Test');
  assert.ok(Array.isArray(st.steps[0].blocks) && st.steps[0].blocks.length === 0, 'La nouvelle étape démarre avec une grille vierge');
  const added = performAddStep(st);
  const newStep = added.updatedStory.steps[added.newIndex];
  assert.ok(Array.isArray(newStep.blocks) && newStep.blocks.length === 0, 'Une étape ajoutée démarre avec une grille vierge');

  const legacyStep = {
    ...createNewStep(2),
    blocks: undefined,
    description: '<p>Observation terrain importante</p>',
    media: { type: 'image', url: 'https://example.com/photo.jpg', caption: 'Berge' },
  };
  const migrated = resolveStepBlocks(legacyStep);
  assert.equal(migrated.length, 2, 'Étape historique migrée en 1 bloc média + 1 bloc texte');
  assert.equal(migrated[0].type, 'image');
  assert.equal(migrated[1].type, 'text');

  const csvSteps = parseCSVToSteps('titre,lat,lng,description,image\nÉtape A,45.8,1.2,Texte CSV,https://example.com/x.jpg');
  assert.equal(csvSteps.length, 1);
  assert.equal(csvSteps[0].blocks?.length, 2, 'Import CSV migré automatiquement en blocs');

  assert.equal(STEP_BLOCK_CATALOG.some((i) => i.type === 'button' || i.type === 'form' || i.type === 'map'), false, 'Pas de blocs web/carte dans les panneaux StoryMap');

  const withBlocks = createNewStory('StoryMap Blocs');
  withBlocks.steps[0].blocks = [
    { id: 'sb1', type: 'text', x: 0, y: 0, w: 4, h: 2, data: { text: '<h2>Note de terrain</h2><p>Contenu riche</p>' } },
  ];
  const smHtml = generateStandaloneHTML(withBlocks);
  assert.ok(smHtml.includes('renderStepBlockEl'), 'Le runtime Mode 1 supporte les blocs de grille');
  const roundtrip = extractStoryFromHTML(smHtml);
  assert.equal(roundtrip.steps[0].blocks?.[0]?.type, 'text');
  console.log('   -> Grille vierge StoryMap, migration CSV/historique et runtime Mode 1 : OK.');
}

// 3. Optimiseur HTML & Bundle modulaire AFE (<= 195 lignes)
console.log('3. Test optimiseur de sortie HTML et bundle modulaire AFE ZIP...');
{
  const fakePng = 'data:image/png;base64,' + 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ'.repeat(12);
  const doc = createNewStory('Projet AFE Optimisé');
  doc.mode = 'rich-document';
  doc.brand = { logo: fakePng };
  doc.pages = [{
    id: 'p1', title: 'Observation Glane',
    layout: { format: 'a4-portrait', gridColumns: 6, gridRows: 8 },
    blocks: [
      { id: 'b1', type: 'image', x: 0, y: 0, w: 3, h: 2, data: { url: fakePng } },
      { id: 'b2', type: 'image', x: 3, y: 0, w: 3, h: 2, data: { url: fakePng } },
      { id: 'b3', type: 'text', x: 0, y: 2, w: 4, h: 2, data: { text: '<p>Contenu scientifique réel</p>' } },
      { id: 'b4', type: 'text', x: 0, y: 4, w: 2, h: 1, data: { text: 'Rédigez votre paragraphe de récit…' } },
    ],
  }];

  const diag = analyzeStoryForOptimization(doc);
  assert.ok(diag.duplicateImages >= 1, 'Doit détecter les doublons base64');
  assert.ok(diag.emptyOrBoilerplateBlocks >= 1, 'Doit détecter le texte modèle résiduel');

  const cleaned = cleanStoryBoilerplate(doc);
  assert.equal(cleaned.removedCount, 1, 'Le texte modèle résiduel doit être nettoyé');

  const html = generateDocumentHTML(doc);
  assert.ok(html.includes('afe-assets-manifest'), 'Les DataURLs dupliquées dans le DOM doivent être factorisées');
  assert.ok(!html.includes('id="story-data"'), 'Pas de script story-data redondant');

  const optManual = optimizeStandaloneHTML(`<img src="${fakePng}"><img src="${fakePng}"><script id="storymap-data" type="application/json">{}</script><script id="story-data" type="application/json">{}</script>`);
  assert.ok(optManual.report.dedupedAssets === 1 && optManual.report.accessibilityFixes === 2);
  assert.ok(optManual.report.optimizedBytes < optManual.report.rawBytes, 'Le poids HTML optimisé doit être inférieur au brut');

  const bundle = await buildAfeStaticSiteBundle(doc, { maxLinesPerFile: 195, compressImages: false, cleanBoilerplate: true });
  const names = bundle.entries.map((e) => e.name);
  assert.ok(names.includes('index.html'), 'index.html présent');
  assert.ok(names.includes('css/tokens.css') && names.includes('css/layout.css') && names.includes('css/components.css'), 'CSS modulaires AFE présents');
  assert.ok(names.includes('js/render.js') && names.includes('js/app.js'), 'Scripts JS modulaires présents');
  assert.ok(names.some((n) => n.startsWith('js/data-chunk-')), 'Data chunks présents');
  assert.ok(names.some((n) => n.startsWith('assets/')), 'Assets externalisés dans assets/');
  assert.ok(names.includes('wiki/Home.md'), 'Wiki embarqué généré');

  for (const e of bundle.entries) {
    if (/\.(html|css|js|md)$/i.test(e.name) && typeof e.data === 'string') {
      const lineCount = e.data.split('\n').length;
      assert.ok(lineCount <= 195, `Fichier exporté ${e.name} dépasse 195 lignes (${lineCount})`);
    }
  }
  console.log(`   -> Optimiseur HTML & Bundle modulaire AFE (${bundle.fileCount} fichiers, ${bundle.assetCount} asset(s) dédupliqués) : OK.`);
}

// 4. Modules spécialisés Page Web & Brochure PDF + renommage UI
console.log('4. Test modules finalisation Page Web / Brochure PDF et libellés UI...');
{
  for (const f of ['src/components/dialogs/NewStoryModal.tsx', 'src/components/dialogs/BrochureModal.tsx', 'src/components/document/DocumentEditor.tsx', 'src/components/dashboard/StoryCard.tsx', 'public/landing.html']) {
    const s = fs.readFileSync(f, 'utf8');
    assert.ok(!s.includes('Brochure A4'), `${f} ne doit plus afficher "Brochure A4"`);
  }
  assert.ok(fs.readFileSync('src/components/dialogs/NewStoryModal.tsx', 'utf8').includes('Page Web'));

  const webDoc = createNewStory('Site Demo');
  webDoc.mode = 'rich-document'; webDoc.subtitle = '';
  webDoc.pages = [{ id: 'p1', title: 'P1', layout: { format: 'responsive', gridColumns: 6, gridRows: 8 }, blocks: [
    { id: 'img1', type: 'image', x: 0, y: 0, w: 3, h: 2, data: { url: 'https://example.com/1.jpg', caption: 'Belvédère' } },
    { id: 'btn1', type: 'button', x: 3, y: 0, w: 2, h: 1, data: { label: 'Suivant', triggerType: 'page', targetPageIndex: 9 } },
    { id: 'emp1', type: 'text', x: 0, y: 2, w: 2, h: 1, data: { text: '' } },
  ] }];
  const wAudit = runWebAudit(webDoc);
  assert.ok(wAudit.issues.some((i) => i.code === 'IMG_NO_ALT') && wAudit.issues.some((i) => i.code === 'BTN_BAD_PAGE'));
  const wFixed = await applyWebImprovements(webDoc, { compressImages: false });
  assert.ok(wFixed.story.subtitle.length > 0, 'Sous-titre SEO auto-généré');
  assert.equal(wFixed.story.pages[0].blocks[0].data.alt, 'Belvédère');
  assert.equal(wFixed.story.pages[0].blocks[1].data.targetPageIndex, 0);
  assert.equal(wFixed.story.pages[0].blocks.length, 2, 'Bloc vide retiré');

  const broch = createNewStory('Brochure Demo');
  broch.mode = 'brochure'; broch.format = 'screen-16-9';
  broch.maps = [{ id: 'm1', name: 'Carte', mapStyle: 'positron', view: { center: [2.3, 48.8], zoom: 11 } }];
  broch.pages = [{ id: 'p1', title: 'P1', layout: { format: 'screen-16-9', gridColumns: 6, gridRows: 8, marginMm: 6 }, blocks: [
    { id: 'bw', type: 'button', x: 0, y: 0, w: 2, h: 1, data: { label: 'Clic' } },
    { id: 'bg', type: 'gallery', x: 2, y: 0, w: 2, h: 2, data: { images: ['https://example.com/a.jpg', 'https://example.com/b.jpg'] } },
    { id: 'bm', type: 'map', x: 0, y: 2, w: 4, h: 3, data: { mapId: 'm1' } },
  ] }];
  const bAudit = runBrochurePdfAudit(broch);
  assert.ok(bAudit.webOnlyBlocksCount === 1 && bAudit.findings.some((f) => f.category === 'layout'));
  const bFixed = await applyBrochurePdfImprovements(broch, { highResPrintCompress: false });
  assert.equal(bFixed.story.format, 'a4-portrait');
  assert.equal(bFixed.story.pages[0].blocks.some((b) => b.type === 'button' || b.type === 'gallery'), false, 'Blocs web/galeries convertis pour PDF');
  assert.ok(String(bFixed.story.pages[0].blocks.find((b) => b.type === 'map')?.data.caption).includes('OpenStreetMap'));
  console.log('   -> Modules Page Web & Brochure PDF et libellés UI : OK.');
}

console.log('\n✅ TOUTES LES VÉRIFICATIONS WYSIWYG, GRILLE STORYMAP & OPTIMISEUR AFE SONT AU VERT !');

/**
 * StoryMap — Vérification de l'outil de récupération de sauvegardes JSON / HTML
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { recoverStoryFromRawText } from '../src/core/storyRecovery.ts';
import { movePage, duplicatePage, deletePageAt } from '../src/core/pageOperations.ts';
import { parseStoryJSON } from '../src/core/io.ts';
import { generateDocumentHTML } from '../src/core/publishDocument.ts';

console.log('=== VÉRIFICATION OUTIL DE RÉCUPÉRATION DE SAUVEGARDES ===\n');

// 1. JSON malformé (virgule traînante + fin tronquée) + police avec espace + mapId cassé
const brokenJson = `{
  "id": "rec-1",
  "version": "2.0.0",
  "title": "  Récit tronqué  ",
  "mode": "rich-document",
  "appearance": { "headingFont": " Cinzel", "bodyFont": "Arial " },
  "maps": [{ "id": "m1", "name": "Carte 1", "mapStyle": "positron", "view": { "center": [2.35, 48.85], "zoom": 11 }, "layers": [] }],
  "pages": [{ "id": "p1", "title": "Page 1", "layout": { "format": "responsive", "gridColumns": 4, "gridRows": 8 }, "blocks": [
    { "id": "b1", "type": "map", "x": -1, "y": 0, "w": 0, "h": 2, "data": { "mapId": "inexistant" }, }
  ]`;

const rec1 = recoverStoryFromRawText(brokenJson, 'rec.storymap.json');
assert.equal(rec1.recoveredFromMalformedJson, true, 'Détecte et répare un JSON tronqué');
assert.equal(rec1.story.title, 'Récit tronqué');
assert.equal(rec1.story.schemaVersion, 2);
assert.equal(rec1.story.appearance.headingFont, 'Cinzel');
assert.equal(rec1.story.pages?.[0]?.blocks?.[0]?.x, 0);
assert.equal(rec1.story.pages?.[0]?.blocks?.[0]?.w, 1);
assert.equal(rec1.story.pages?.[0]?.blocks?.[0]?.data?.mapId, 'm1', 'Référence carte cassée réattribuée à maps[0]');

// 2. Déduplication de charte graphique gonflée
const fakeLogo = 'data:image/png;base64,' + 'A'.repeat(20_000);
const bloated = JSON.stringify({
  id: 'rec-2', version: '2.0.0', title: 'Charte Lourde', mode: 'rich-document',
  brand: { logo: fakeLogo },
  graphicCharter: {
    schemaVersion: '1.0.0', kind: 'graphic-charter', context: 'light',
    logo: { variants: { primary: fakeLogo, light: fakeLogo, dark: fakeLogo } },
    variants: {
      light: { context: 'light', logo: { variants: { primary: fakeLogo } }, colors: { primary: '#111' } },
      dark: { context: 'dark', logo: { variants: { primary: fakeLogo } }, colors: { primary: '#222' } },
      colored: { context: 'colored', logo: { variants: { primary: fakeLogo } }, colors: { primary: '#333' } },
    },
  },
});
const rec2 = recoverStoryFromRawText(bloated);
assert.ok(rec2.recoveredBytes < rec2.originalBytes * 0.75, 'Réduction significative après déduplication de charte');
assert.equal(rec2.story.graphicCharter?.variants?.light?.logo, undefined);

// 3. Vérification du fichier réparé vivez-noel-a-la-scandinavie.storymap.json s'il est présent
if (fs.existsSync('vivez-noel-a-la-scandinavie.storymap.json')) {
  const raw = fs.readFileSync('vivez-noel-a-la-scandinavie.storymap.json', 'utf8');
  const parsed = parseStoryJSON(raw);
  assert.equal(parsed.schemaVersion, 2);
  assert.equal(parsed.appearance.headingFont, 'Cinzel');
  assert.equal(parsed.graphicCharter?.variants?.light?.logo, undefined);
  assert.ok(raw.length < 20_000_000, 'Taille nettement inférieure aux 42,3 Mo initiaux');
  const html = generateDocumentHTML(parsed);
  assert.ok(html.includes('Vivez Noël a la Scandinavie'));
}

// 4. Opérations sur les pages (réordonner, dupliquer, supprimer) + réindexation des boutons
{
  const pages = [
    { id: 'p0', title: 'Accueil', layout: { format: 'responsive', gridColumns: 4, gridRows: 8 }, blocks: [{ id: 'hn1', type: 'hero-nav', x: 0, y: 1, w: 1, h: 1, data: { label: 'Contact', triggerType: 'page', targetPageIndex: 2 } }] },
    { id: 'p1', title: 'Carte', layout: { format: 'responsive', gridColumns: 4, gridRows: 8 }, blocks: [] },
    { id: 'p2', title: 'Contact', layout: { format: 'responsive', gridColumns: 4, gridRows: 8 }, blocks: [] },
  ];
  const moved = movePage(pages, 2, 1);
  assert.deepEqual(moved.pages.map((p) => p.title), ['Accueil', 'Contact', 'Carte']);
  assert.equal(moved.pages[0].blocks[0].data.targetPageIndex, 1, 'Cible bouton suivie après déplacement de page');

  const dup = duplicatePage(moved.pages, 0);
  assert.equal(dup.pages.length, 4);
  assert.equal(dup.pages[1].title, 'Accueil (copie)');
  assert.notEqual(dup.pages[1].id, dup.pages[0].id);
  assert.notEqual(dup.pages[1].blocks[0].id, dup.pages[0].blocks[0].id);
  assert.equal(dup.pages[0].blocks[0].data.targetPageIndex, 2, 'Cible bouton décalée après duplication avant la cible');

  const del = deletePageAt(dup.pages, 1);
  assert.equal(del.pages.length, 3);
  assert.equal(del.pages[0].blocks[0].data.targetPageIndex, 1, 'Cible bouton réajustée après suppression');
}

console.log('✅ TOUTES LES VÉRIFICATIONS DE RÉCUPÉRATION SONT VALIDÉES !');

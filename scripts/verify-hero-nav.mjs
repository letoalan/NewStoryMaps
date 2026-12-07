/**
 * StoryMap — Vérification Boutons de navigation du Hero (ancrage, état grisé, intégration & rétrocompatibilité)
 */

import assert from 'node:assert/strict';
import { createNewStory } from '../src/core/defaults.ts';
import { isCellAttachedBelowHero, getDisabledTypesForCell, collectAttachedHeroNavBlocks, resolveHeroNavLabel } from '../src/core/heroNavBlocks.ts';
import { convertBlockTypePreservingContent, getAvailableCatalogItems } from '../src/core/blockCatalog.ts';
import { generateDocumentHTML } from '../src/core/publishDocument.ts';
import { generateBrochurePrintHTML } from '../src/core/publishBrochure.ts';
import { extractStoryFromHTML } from '../src/core/publish.ts';
import { isBlockAllowedInBrochure, convertRichDocumentToBrochure } from '../src/core/brochure.ts';

console.log('=== VÉRIFICATION BOUTONS DE NAVIGATION DU HERO ===\n');

// 1. Disponibilité du type dans le catalogue Web (et exclusion en Brochure/StoryMap)
assert.ok(getAvailableCatalogItems('rich-document').some((i) => i.type === 'hero-nav'));
assert.equal(getAvailableCatalogItems('brochure').some((i) => i.type === 'hero-nav'), false);
assert.equal(isBlockAllowedInBrochure('hero-nav'), false);

// 2. Détection d'ancrage collé aux lignes en bas du Hero & état grisé ailleurs
const hero = { enabled: true, mediaType: 'photo', title: 'Hero Test' };
const blocks = [
  { id: 't1', type: 'title', x: 0, y: 0, w: 4, h: 1, data: { text: 'Hero Test', level: 1 } },
  { id: 'hn1', type: 'hero-nav', x: 0, y: 1, w: 1, h: 1, data: { label: 'Accueil', triggerType: 'page', targetPageIndex: 0 } },
  { id: 'hn2', type: 'hero-nav', x: 1, y: 1, w: 1, h: 1, data: { label: 'Carte', triggerType: 'page', targetPageIndex: 1 } },
];

assert.equal(isCellAttachedBelowHero(blocks, hero, 0, 1, 'hn1'), true, 'Cellule collée directement sous le Hero autorisée');
assert.equal(isCellAttachedBelowHero(blocks, hero, 2, 1), true, 'Cellule libre collée directement sous le Hero autorisée');
assert.equal(isCellAttachedBelowHero(blocks, hero, 0, 2), true, 'Chaîne verticale contiguë sous un hero-nav collé autorisée');
assert.equal(isCellAttachedBelowHero(blocks, hero, 2, 2), false, 'Cellule séparée du Hero par une ligne vide doit être grisée');
assert.ok(getDisabledTypesForCell(blocks, hero, 2, 2)['hero-nav'], 'Type hero-nav grisé si non collé');
assert.equal(getDisabledTypesForCell(blocks, hero, 2, 1)['hero-nav'], undefined, 'Type hero-nav actif si collé');
assert.ok(getDisabledTypesForCell(blocks, { ...hero, enabled: false }, 2, 1)['hero-nav'], 'Type grisé si Hero désactivé');

const attached = collectAttachedHeroNavBlocks(blocks, hero);
assert.equal(attached.length, 2, 'Collecte exacte des boutons collés sous le Hero');

// Libellés par défaut remplacés par les titres de pages cibles, libellés personnalisés conservés
const titled = [{ title: 'Découverte' }, { title: 'Localisation' }, { title: 'Description' }];
assert.equal(resolveHeroNavLabel({ id: 'a', type: 'hero-nav', x: 0, y: 1, w: 1, h: 1, data: { label: 'Bouton d’action', triggerType: 'page', targetPageIndex: 1 } }, titled), 'Localisation');
assert.equal(resolveHeroNavLabel({ id: 'b', type: 'hero-nav', x: 0, y: 1, w: 1, h: 1, data: { label: "Bouton d'action", triggerType: 'page', targetPageAction: 'next' } }, titled, 1), 'Description');
assert.equal(resolveHeroNavLabel({ id: 'c', type: 'hero-nav', x: 0, y: 1, w: 1, h: 1, data: { label: 'Nos sentiers', triggerType: 'page', targetPageIndex: 2 } }, titled), 'Nos sentiers');

// 3. Conversion et valeurs par défaut lors de l'insertion
const converted = convertBlockTypePreservingContent({ id: 'x', type: 'text', x: 2, y: 1, w: 1, h: 1, data: { text: 'Chapitre 3' } }, 'hero-nav');
assert.equal(converted.type, 'hero-nav');
assert.equal(converted.data.triggerType, 'page');
assert.equal(converted.data.targetPageIndex, 2);

// 4. Intégration dans le Hero lors de la finalisation HTML + rétrocompatibilité Page 0 et Brochure
const doc = createNewStory('Hero Nav Integration');
doc.mode = 'rich-document'; doc.format = 'responsive';
doc.hero = hero;
doc.pages = [
  { id: 'p1', title: 'Intro', layout: { format: 'responsive', gridColumns: 4, gridRows: 8 }, blocks: [...blocks, { id: 'txt1', type: 'text', x: 0, y: 2, w: 4, h: 1, data: { text: 'Corps page 1' } }] },
  { id: 'p2', title: 'Détails', layout: { format: 'responsive', gridColumns: 4, gridRows: 8 }, blocks: [{ id: 'txt2', type: 'text', x: 0, y: 0, w: 4, h: 2, data: { text: 'Corps page 2' } }] },
];

const webHtml = generateDocumentHTML(doc);
assert.ok(webHtml.includes('class="hero-integrated-nav"'), 'Barre intégrée générée dans le Hero à la finalisation');
const p0Chunk = webHtml.split('id="page-1"')[0].split('id="page-0"')[1] || '';
assert.ok(!p0Chunk.includes('id="block-hn1"') && !p0Chunk.includes('id="block-hn2"'), 'Boutons retirés des cellules de grille hors Hero');
assert.ok(p0Chunk.includes('Corps page 1') && p0Chunk.includes('grid-row:1 / span 1'), 'Lignes vides supérieures repliées sans espace vertical inutile');

// Vérification conservation lecteur vidéo YouTube (pas de remplacement image) + politique referrer
const ytDoc = createNewStory('Hero YouTube');
ytDoc.mode = 'rich-document'; ytDoc.format = 'responsive';
ytDoc.hero = { enabled: true, mediaType: 'video', mediaUrl: 'https://youtu.be/dQw4w9WgXcQ', title: 'Vidéo YT' };
ytDoc.pages = [{ id: 'p1', title: 'Accueil', layout: { format: 'responsive', gridColumns: 4, gridRows: 8 }, blocks: [{ id: 't1', type: 'title', x: 0, y: 0, w: 4, h: 1, data: { text: 'Vidéo YT', level: 1 } }] }];
const ytHtml = generateDocumentHTML(ytDoc);
assert.ok(ytHtml.includes('<meta name="referrer" content="strict-origin-when-cross-origin">'), 'Meta referrer strict-origin-when-cross-origin présent');
assert.ok(ytHtml.includes('<iframe class="hero-video hero-iframe"') && ytHtml.includes('referrerpolicy="strict-origin-when-cross-origin"') && ytHtml.includes('data-watch-url="https://www.youtube.com/watch?v=dQw4w9WgXcQ"'), 'Lecteur iframe YouTube conservé avec referrerpolicy');
assert.ok(!ytHtml.includes('hqdefault.jpg') && !ytHtml.includes('f.remove()'), 'La vidéo n’est jamais remplacée par une image statique');

const roundtrip = extractStoryFromHTML(webHtml);
assert.equal(roundtrip.pages?.[0]?.blocks?.filter((b) => b.type === 'hero-nav').length, 2, 'Sauvegarde JSON embarquée intacte pour réédition');

// Page 0 + hero-nav combinés
doc.documentNavigation = { mode: 'hero-menu-slides' };
const page0Html = generateDocumentHTML(doc);
assert.ok(page0Html.includes('id="hero-page-0"') && page0Html.includes('class="hero-integrated-nav"'), 'Intégration directe dans le Hero Page 0');

// Exclusion propre en Brochure PDF + sélection multi-cartes (data.mapId & rétrocompatibilité binding.mapId)
const brochureRes = convertRichDocumentToBrochure(doc);
assert.equal(brochureRes.brochure.pages?.[0]?.blocks?.some((b) => b.type === 'hero-nav'), false, 'Exclus proprement en conversion Brochure PDF');

const multiMapDoc = createNewStory('Multi Cartes');
multiMapDoc.mode = 'rich-document'; multiMapDoc.format = 'responsive';
multiMapDoc.maps = [
  { id: 'map-1', name: 'Carte 1', mapStyle: 'positron', view: { center: [2.35, 48.85], zoom: 11 }, layers: [] },
  { id: 'map-2', name: 'Carte 2', mapStyle: 'voyager', view: { center: [4.83, 45.76], zoom: 12 }, layers: [] },
];
multiMapDoc.pages = [{ id: 'p1', title: 'P1', layout: { format: 'responsive', gridColumns: 4, gridRows: 8 }, blocks: [
  { id: 'm1', type: 'map', x: 0, y: 0, w: 2, h: 2, data: { title: 'Par défaut (rétrocompat)' } },
  { id: 'm2', type: 'map', x: 2, y: 0, w: 2, h: 2, data: { title: 'Choix explicite', mapId: 'map-2' }, binding: { mapId: 'map-1', action: 'overview' } },
  { id: 'm3', type: 'map', x: 0, y: 2, w: 2, h: 2, data: { title: 'Ancien binding seul' }, binding: { mapId: 'map-2', action: 'overview' } },
] }];
const mmWeb = generateDocumentHTML(multiMapDoc);
assert.ok(mmWeb.includes('id="doc-map-m2" data-map-id="map-2"'), 'data.mapId prioritaire sur la 2e carte en Page Web');
assert.ok(mmWeb.includes('id="doc-map-m3" data-map-id="map-2"'), 'Rétrocompatibilité binding.mapId seul préservée');
const mmPdf = generateBrochurePrintHTML({ ...multiMapDoc, mode: 'brochure', format: 'a4-portrait' });
assert.ok(mmPdf.includes('id="doc-map-m2" data-map-id="map-2"') && mmPdf.includes('id="doc-map-m3" data-map-id="map-2"'), 'Sélection multi-cartes identique en Brochure PDF');

console.log('✅ TOUTES LES VÉRIFICATIONS BOUTONS DE NAVIGATION DU HERO SONT VALIDÉES !');

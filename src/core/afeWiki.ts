/**
 * StoryMap — Générateur automatique de Wiki modulaire AFE (<= maxLines par fichier Markdown)
 */

export interface WikiMetaInfo {
  title: string;
  sectionCount: number;
  photoCount: number;
  chunkCount: number;
  mapPointCount: number;
  maxLines: number;
}

/** Découpe un texte Markdown en fichiers de maxLines lignes maximum (AFE wiki-generator) */
export function splitTextByMaxLines(basePath: string, content: string, maxLines = 195): Array<{ name: string; data: string }> {
  const limit = Math.max(40, maxLines);
  const lines = content.split('\n');
  if (lines.length <= limit) return [{ name: basePath, data: content }];

  const files: Array<{ name: string; data: string }> = [];
  const extIdx = basePath.lastIndexOf('.');
  const stem = extIdx > -1 ? basePath.slice(0, extIdx) : basePath;
  const ext = extIdx > -1 ? basePath.slice(extIdx) : '.md';

  for (let i = 0; i < lines.length; i += limit) {
    const partIdx = files.length + 1;
    const path = partIdx === 1 ? basePath : `${stem}-part${partIdx}${ext}`;
    files.push({ name: path, data: lines.slice(i, i + limit).join('\n') });
  }
  return files;
}

/** Produit la documentation Wiki embarquée dans le ZIP modulaire AFE */
export function buildAfeWikiEntries(meta: WikiMetaInfo): Array<{ name: string; data: string }> {
  const home = [
    `# Wiki — ${meta.title}`,
    '',
    'Site statique modulaire généré par **NewStoryMaps** selon les principes du dépôt **AFE** :',
    `- **Limite stricte** : chaque fichier HTML, CSS, JS et Markdown respecte <= ${meta.maxLines} lignes.`,
    `- **Sections / Étapes** : ${meta.sectionCount}`,
    `- **Médias externalisés et dédupliqués** : ${meta.photoCount} fichier(s) dans \`assets/\``,
    `- **Points cartographiques** : ${meta.mapPointCount}`,
    `- **Segments de données** : ${meta.chunkCount} fichier(s) \`js/data-chunk-*.js\``,
    '',
    '## Navigation',
    '1. [Architecture HTML et CSS](Architecture-HTML-CSS.md)',
    '2. [Fonctions JavaScript et Données](Fonctions-JS.md)',
  ].join('\n');

  const arch = [
    '# Architecture HTML et CSS',
    '',
    '## `index.html`',
    '- Squelette HTML5 sémantique (`<header>`, `<nav>`, `<main>`, `<footer>`) accessible ARIA.',
    '- Charge les feuilles CSS modulaires puis les segments de données et scripts applicatifs.',
    '',
    '## `css/tokens.css`',
    '- Variables CSS extraites de la charte active (`--color-primary`, `--color-secondary`, `--color-accent`, `--font-heading`, `--font-body`, `--radius`).',
    '',
    '## `css/layout.css` & `css/components.css`',
    '- Séparation stricte mise en page (topbar, bannière hero avec cartouche opaque, footer) et composants (encadrés, tableaux, galerie, lightbox, carte).',
  ].join('\n');

  const scripts = [
    '# Fonctions JavaScript et Données',
    '',
    '## `js/data-chunk-*.js`',
    `- Instructions atomiques réparties pour ne jamais dépasser ${meta.maxLines} lignes par fichier.`,
    '- Alimentent `window.SITE_ARTICLES`, `window.SITE_PHOTO_MAP`, `window.SITE_GALLERY` et `window.SITE_MAP_POINTS`.',
    '',
    '## `js/render.js`',
    '- `renderBlock(b)` : Construit le DOM de chaque bloc éditorial.',
    '- `renderAfeSite()` : Monte les sections et la galerie.',
    '',
    '## `js/app.js`',
    '- `setTab(id)` : Gère la navigation par onglets et attributs `aria-pressed`.',
    '- `initMap()` : Initialise MapLibre ou le repli hors-ligne.',
    '- `initLightbox()` : Gère l’agrandissement des photographies.',
  ].join('\n');

  return [
    ...splitTextByMaxLines('wiki/Home.md', home, meta.maxLines),
    ...splitTextByMaxLines('wiki/Architecture-HTML-CSS.md', arch, meta.maxLines),
    ...splitTextByMaxLines('wiki/Fonctions-JS.md', scripts, meta.maxLines),
  ];
}

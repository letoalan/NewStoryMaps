# Plan d’implémentation — Hero transparent & logo détouré, Export plein écran et Formats Web / PDF paramétrables

Ce document décrit l’architecture et les étapes d’implémentation des trois évolutions demandées pour les modes **Page Web** (`rich-document`) et **Brochure** (`brochure`), en respectant les contraintes existantes du dépôt (notamment la limite stricte **≤ 195 lignes** par fichier contrôlée par `scripts/verify-n5.mjs`).

---

## 1. Héro : conteneur transparent, détourage automatique du logo, placement et taille libres

### 1.1 Objectif fonctionnel
- Supprimer le cartouche opaque autour du texte/logo du Hero (`HeroConfig` / bloc `title` avec `hero.enabled`) pour que le conteneur du Hero reste **transparent**.
- Détourer automatiquement le logo importé (suppression des fonds unis type carré noir ou blanc issu de Canva/JPEG) pour produire un PNG à canal alpha transparent.
- Permettre à l’utilisateur de **choisir la position** et **la taille** du logo à l’intérieur du conteneur Hero, tout en garantissant qu’il ne déborde jamais des bornes du Hero.

### 1.2 Évolutions du modèle de données
Dans `src/types/theme.ts` (`HeroConfig`) :
- `logoPlacement?: 'top-left' | 'top-center' | 'top-right' | 'center-left' | 'center' | 'center-right' | 'bottom-left' | 'bottom-center' | 'bottom-right' | 'custom'`
- `logoPosXPct?: number` (borné `[2, 98]`, utilisé en placement libre `custom` ou calculé depuis les presets)
- `logoPosYPct?: number` (borné `[4, 96]`)
- `logoSizePx?: number` (hauteur cible en `px`, bornée `[24, 160]` et limitée dynamiquement à la hauteur disponible du conteneur Hero)
- `logoAutoCutout?: boolean` (activé par défaut à `true`)

### 1.3 Module de détourage automatique côté client (`src/core/logoCutout.ts` — nouveau, ~110 lignes)
- Fonction pure asynchrone `autoCutoutLogo(dataUrlOrUrl: string, options?: { tolerance?: number; featherPx?: number }): Promise<string>` exécutée via `<canvas>` HTML5 :
  1. Chargement de l’image (`Image`, `crossOrigin = 'anonymous'` avec `try/catch` si CORS bloquant → repli sans erreur sur l’image source).
  2. Échantillonnage des 4 coins (et bordures) pour identifier la couleur d’arrière-plan dominante et vérifier l’uniformité du fond (ne pas altérer un logo déjà transparent ayant déjà de l’alpha `< 250` sur ses coins).
  3. Propagation par composante connexe (**flood-fill depuis les bords externes** de l’image) afin de supprimer uniquement l’arrière-plan extérieur sans percer les zones intérieures claires/sombres du motif du logo.
  4. Adoucissement des contours (`feathering` 1–2 px selon la distance chromatique) puis recadrage (`trim`) sur la boîte englobante des pixels opaques pour éviter les marges vides qui faussent la taille perçue et l’alignement.
  5. Export en `image/png` (`canvas.toDataURL('image/png')`).
- Branches d’appel :
  - `src/components/dialogs/CharterImportModal.tsx` / `src/core/graphicCharter.ts` : lors de l’import d’une charte JSON contenant un logo base64 à fond opaque (ex. `afe-glane-autumn.json`), déclencher `autoCutoutLogo` avant sauvegarde dans `story.brand.logo` et `story.hero.logoUrl`.
  - `src/components/dialogs/SettingsModal.tsx` (onglets *Charte & Surfaces* et *Couverture Hero*) : lors de l’import fichier d’un logo ou via un bouton « Détourer le logo » / case à cocher `Détourage automatique`.

### 1.4 Rendu transparent et positionnement borné du logo
- `src/core/heroCartouche.ts` (refactorisé en `resolveHeroLogoLayout` + rendu transparent) :
  - **Conteneur texte/logo transparent** : `background: transparent`, `border: none`, `box-shadow: none`, pas de `backdrop-filter`, pas de pastille opaque `.hero-logo-plate` derrière le logo.
  - Lisibilité du titre et du sous-titre assurée uniquement par le voile de contraste (`veilCss`) du Hero et un léger `text-shadow` contrasté (en supprimant l’usage de la couleur secondaire peu contrastée sur photo dans `TextBlock.tsx`).
  - **Calcul de position bornée dans le conteneur Hero** :
    - Le logo est placé en `position: absolute` dans le conteneur Hero (`position: relative; overflow: hidden`) ou ancré selon `logoPlacement` / `(logoPosXPct, logoPosYPct)` :
      - `left: clamp(8px, ${x}%, calc(100% - 8px))` / `top: clamp(8px, ${y}%, calc(100% - 8px))` avec décalage proportionnel `transform: translate(-${x}%, -${y}%)` pour que le point d’ancrage glisse naturellement du bord haut/gauche au bord bas/droite sans jamais sortir du conteneur.
    - **Contraintes de taille** : `height: auto; width: auto; max-height: min(${logoSizePx}px, calc(100% - 16px)); max-width: calc(100% - 24px); object-fit: contain;`.
- Éditeur (`src/components/document/blocks/TextBlock.tsx`, `src/components/document/HeroSection.tsx`, `src/components/dialogs/SettingsModal.tsx`) :
  - Sélecteur rapide 9 positions + curseurs fins `Position X (%)`, `Position Y (%)` et `Taille du logo (px)` dans l’onglet *Couverture Hero* de `SettingsModal.tsx` (et glisser-déposer direct du logo à la souris dans `TextBlock.tsx` / `HeroSection.tsx` en mode édition avec bornage `[4, 96]`).
- Parité export (`src/core/heroRenderer.ts` et `src/core/publishDocumentBlocks.ts`) :
  - Réutiliser exactement les mêmes règles CSS de placement et de taille bornée pour que la prévisualisation éditeur et le HTML exporté soient identiques.

---

## 2. Page HTML autonome plein navigateur (sans interface externe) & navigation inter-pages

### 2.1 Objectif fonctionnel
- Dans `generateDocumentHTML`, supprimer l’en-tête externe (`<header>` avec Sommaire, Diapositive/Vertical/Horizontal, Plein écran), le tiroir `<aside id="toc-drawer">` et le pied de page `<footer id="slide-footer">`.
- Le document HTML occupe **100 % du viewport du navigateur** (`margin: 0; padding: 0; width: 100%`), sur le fond de page défini par la charte du projet.
- Le passage d’une page à l’autre s’effectue exclusivement :
  1. par **scroll vertical** (avec option d’accroche / scroll automatique configurable), ou
  2. par **appui sur un bouton paramétré** intégré dans une page (`ButtonBlock` avec `triggerType: 'page'`).

### 2.2 Évolutions du modèle de données
Dans `src/types/story.ts` (ou `themeTokens` / `appearance`) :
- `documentNavigation?: { mode: 'scroll' | 'auto-scroll' | 'button-only'; snapToPage?: boolean; autoScrollIntervalSec?: number }`
  - `scroll` (défaut) : défilement vertical naturel et fluide (`scroll-behavior: smooth`), avec `IntersectionObserver` qui suit la page courante pour déclencher les cartes MapLibre et vidéos visibles.
  - `auto-scroll` : défilement automatique minuté entre `#page-0`, `#page-1`, … (mis en pause au survol, focus clavier, interaction carte ou si `prefers-reduced-motion: reduce`).
  - `button-only` : passage entre pages piloté par les boutons d’action (`triggerType: 'page'`) — masquer/verrouiller le scroll libre si l’auteur choisit un parcours guidé par boutons, ou défilement programmatique animé vers la page cible.

### 2.3 Générateur HTML, styles et runtime autonome
- `src/core/publishDocument.ts` :
  - Retirer le markup `<header>`, `<aside id="toc-drawer">` et `<footer id="slide-footer">`.
  - Rendre `<main id="main-stage" class="fullscreen-flow">${pagesHtml}</main>` directement à la racine du `<body>`.
  - Conserver `<script id="storymap-data" type="application/json">` pour le roundtrip réimport et les cartes.
- `src/core/publishStyles.ts` (`getDocumentViewerStyles`) :
  - `html, body { margin: 0; padding: 0; width: 100%; min-height: 100%; background: ${pageBackground}; scroll-behavior: smooth; }`
  - `main.fullscreen-flow { width: 100%; display: flex; flex-direction: column; align-items: stretch; padding: 0; margin: 0; gap: 0; }`
  - Si `snapToPage` est actif : `scroll-snap-type: y proximity;` sur `html` et `scroll-snap-align: start;` sur `.doc-page`.
  - Si `mode === 'button-only'` : `main.button-nav-only .doc-page { display: none; min-height: 100vh; } main.button-nav-only .doc-page.active { display: block; }` ou défilement verrouillé (`overflow: hidden; height: 100vh`) avec transition fluide sur clic bouton.
- `src/core/publishDocumentRuntime.ts` :
  - Remplacer `setProfile` / `toggleToc` / `dots-container` / `prev-btn` / `next-btn` par :
    - `goToPage(idx)`: met à jour `curPage`, initialise les cartes de la page cible (`initDocMaps`), lance ses vidéos autoplay, puis appelle `document.getElementById('page-' + idx).scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' })` (ou bascule `.active` en mode `button-only`).
    - Branchement natif de tous les boutons paramétrés `data-action="goto-page" data-page-idx="..."` (émis par `webFormCatalog.ts` quand `triggerType === 'page'`).
    - `IntersectionObserver` sur `.doc-page` pour déclencher paresseusement `initDocMaps()` et la lecture vidéo à l’entrée dans le viewport lors du scroll.
    - Timer d’`auto-scroll` optionnel respectant `document.hidden`, les interactions utilisateur (wheel/touchstart/mousedown/keydown) et `prefers-reduced-motion`.
- `src/core/webFormCatalog.ts` & `src/components/dialogs/BlockInspectorWebControls.tsx` :
  - S’assurer que l’action `page` d’un bouton permet de choisir précisément « Page suivante », « Page précédente », « Première page » ou une page spécifique `#N`, et expose ce réglage directement dans l’inspecteur Page Web et dans `WebFinalizerModal.tsx` (réglage global du mode de passage de page).

---

## 3. Web responsive naturel vs Brochure PDF à dimensions paramétrables

### 3.1 Module Page Web (`mode: 'rich-document'`) : rendu responsive fluide
- **Constat actuel** : `PageGrid.tsx` (L109) et `publishDocumentBlocks.ts` (L179) imposent encore `width: format === 'screen-16-9' ? '1240px' : ...`, `aspectRatio` et un découpage strict par lignes figées même sur écran étroit.
- **Évolutions prévues** :
  1. `src/core/grid.ts` : pour `format === 'responsive'` (format par défaut recommandé du mode Page Web dans `DocumentEditor.tsx` et appliqué par `webFinalizer.ts`), retourner `aspectRatio: 'auto'` et marquer le mode comme fluide.
  2. `src/core/publishDocumentBlocks.ts` (`renderPublishedPageHTML`) :
     - Lorsque `outputProfile === 'web-interactive'` :
       - `.doc-page` occupe `width: 100%; max-width: 100%; min-height: 100vh; margin: 0; border-radius: 0; box-shadow: none;` (suppression du cadre "page A4 flottante" dans le navigateur).
       - `.page-grid` utilise des variables CSS (`--grid-cols`, `--grid-gap`, `--grid-pad`) et une hauteur libre (`grid-template-rows: none; grid-auto-rows: minmax(72px, auto)` ou hauteur proportionnelle fluide en desktop, auto-expansible sans tronquer le texte).
  3. `src/core/publishStyles.ts` : ajouter les **media queries responsive** sur `.doc-page` et `.page-grid` :
     - **Desktop (`> 1024px`)** : grille complète à `cols` colonnes (`minmax(0, 1fr)`), espacements adaptatifs (`clamp(12px, 2.5vw, 36px)`).
     - **Tablette (`641px .. 1024px`)** : passage fluide en `grid-template-columns: repeat(2, minmax(0, 1fr))`, les blocs étant ordonnés par `(y, x)` via `order` ou reflow CSS (les blocs `w >= cols / 2` passent sur `grid-column: span 2`).
     - **Mobile (`<= 640px`)** : pile verticale 1 colonne (`grid-template-columns: 1fr`), chaque bloc prenant `grid-column: 1 / -1 !important; grid-row: auto !important; min-height` adapté selon le type (`map` ≥ `260px`, `hero` ≥ `180px`, `image` ≥ `200px`, texte/tableau/formulaire hauteur automatique).
  4. `src/components/document/PageGrid.tsx` & `src/components/document/DocumentEditor.tsx` :
     - En format `responsive`, supprimer le verrou `aspectRatio` et ajouter un sélecteur de prévisualisation viewport dans la barre de `DocumentEditor.tsx` (`Écran large`, `Tablette 768px`, `Mobile 390px`) afin de contrôler la mise en page adaptative dès l’édition.
  5. `src/core/webFinalizer.ts` & `src/components/dialogs/WebFinalizerModal.tsx` :
     - Dans `runWebAudit` / `applyWebImprovements`, contrôler la compatibilité responsive (passage en `format: 'responsive'`, vérification ordre mobile et hauteurs minimales des cartes).

### 3.2 Module Brochure (`mode: 'brochure'`) : PDF à taille paramétrable
- **Constat actuel** : `src/types/grid.ts`, `src/core/brochure.ts` et `src/core/publishBrochure.ts` restreignent la brochure aux deux formats `a4-portrait` et `a4-landscape`, et `publishStyles.ts` écrit `@page { size: A4 ... }` et « Brochure cartographique A4 ».
- **Évolutions prévues** :
  1. `src/types/grid.ts` & `src/types/story.ts` :
     - Étendre `PageFormat` ou ajouter une configuration `pdfPageConfig` sur `StoryMap` / `Page.layout` :
       - Préréglages normalisés (`BrochurePdfPreset`) : `'a4'` (`210 × 297 mm`), `'a5'` (`148 × 210 mm`), `'a3'` (`297 × 420 mm`), `'letter'` (`215.9 × 279.4 mm`), `'square-210'` (`210 × 210 mm`), `'custom'` (`customWidthMm` × `customHeightMm` bornés `100..600 mm`).
       - `orientation`: `'portrait' | 'landscape'` (permutant `widthMm` et `heightMm`).
       - `marginMm`: configurable (`5..35 mm`, défaut `15 mm`).
  2. `src/core/grid.ts` :
     - Helper `resolveBrochureDimensions(storyOrConfig, fallbackFormat)` calculant `physicalWidthMm`, `physicalHeightMm`, `aspectRatio`, et adaptant le nombre de colonnes/lignes recommandées pour les petits formats (ex. A5) ou grands formats (ex. A3).
     - Conserver `'a4-portrait'` comme valeur par défaut si aucun format personnalisé n’est défini (compatibilité avec les projets et tests existants).
  3. `src/core/publishStyles.ts` (`getBrochurePrintStyles`) & `src/core/publishBrochure.ts` :
     - Générer dynamiquement `@page { size: ${dims.physicalWidthMm}mm ${dims.physicalHeightMm}mm; margin: 0; }`.
     - Dimensionner `.brochure-sheet` avec `width: ${dims.physicalWidthMm}mm; height: ${dims.physicalHeightMm}mm; padding: ${dims.marginMm}mm;`.
     - Afficher le format réel dans l’en-tête/barre d’impression de `publishBrochure.ts` (ex. `Format A3 Paysage (420×297 mm)` ou `Format personnalisé 240×320 mm`) au lieu de la mention codée en dur `A4`.
  4. `src/core/brochure.ts`, `src/core/brochurePreflight.ts` & `src/core/brochureFinalizer.ts` :
     - Adapter `convertRichDocumentToBrochure` pour conserver/appliquer les dimensions PDF choisies.
     - Calculer la résolution DPI effective et les alertes de marge/débordement à partir des dimensions physiques réelles (`dims.physicalWidthMm`, `dims.physicalHeightMm`), sans rejeter un format valide autre que A4.
  5. `src/components/dialogs/BrochureModal.tsx` :
     - Ajouter les contrôles de paramétrage PDF : sélecteur de format (`A4`, `A5`, `A3`, `Letter`, `Carré`, `Personnalisé mm`), bouton `Portrait / Paysage`, champs largeur/hauteur (mm) et marge (mm), avec recalcul en direct de l’audit DPI et de l’aperçu d’impression.

---

## 4. Ordre d’exécution et découpage des fichiers (règle ≤ 195 lignes)

| Lot | Fichiers créés / modifiés | Points clés |
|---|---|---|
| **Lot 1 — Détourage & Hero transparent** | `src/types/theme.ts`, `src/core/logoCutout.ts` *(nouveau)*, `src/core/heroCartouche.ts`, `src/core/heroRenderer.ts`, `src/core/publishDocumentBlocks.ts`, `src/components/document/blocks/TextBlock.tsx`, `src/components/document/HeroSection.tsx`, `src/components/dialogs/SettingsModal.tsx`, `src/components/dialogs/CharterImportModal.tsx` | Flood-fill canvas PNG transparent, suppression cartouche opaque, position `(X%, Y%)` / 9 points et taille bornée dans le conteneur Hero |
| **Lot 2 — HTML plein navigateur & Navigation** | `src/types/story.ts`, `src/core/publishDocument.ts`, `src/core/publishStyles.ts`, `src/core/publishDocumentRuntime.ts`, `src/components/dialogs/BlockInspectorWebControls.tsx`, `src/components/dialogs/WebFinalizerModal.tsx` | Suppression barre/footer/sommaire externes, plein écran 100 % viewport, scroll fluide/auto + boutons paramétrés |
| **Lot 3 — Web Responsive vs PDF Paramétrable** | `src/types/grid.ts`, `src/core/grid.ts`, `src/core/publishDocumentBlocks.ts`, `src/core/publishStyles.ts`, `src/core/brochure.ts`, `src/core/brochurePreflight.ts`, `src/core/brochureFinalizer.ts`, `src/core/publishBrochure.ts`, `src/core/webFinalizer.ts`, `src/components/document/PageGrid.tsx`, `src/components/document/DocumentEditor.tsx`, `src/components/dialogs/BrochureModal.tsx` | Media queries Desktop/Tablette/Mobile côté Web, presets + dimensions `mm` personnalisées + `@page size` côté Brochure PDF |
| **Lot 4 — Tests & conformité** | `scripts/verify-n5.mjs`, `scripts/verify-charter.mjs`, `scripts/verify-afe-wysiwyg.mjs`, `scripts/verify-p4.mjs`, `scripts/verify-mode3.mjs` | Adapter les tests DOM (`verify-n5.mjs` L107 qui simulait `#toc-btn`/`#slide-footer`/`#prof-slide`), ajouter des tests unitaires pour `logoCutout`, placement borné du logo, `@page` PDF personnalisé et reflow responsive, puis valider `npm run build` + `npm test` (tous fichiers ≤ 195 lignes) |

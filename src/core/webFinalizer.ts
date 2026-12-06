/**
 * StoryMap — Module d'audit, d'amélioration et de finalisation Web (Mode Page Web uniquement)
 */

import type { StoryMap } from '../types/story';
import type { Block } from '../types/project';
import { extractProjectThemeTokens, measureColorContrast } from './themeResolver';
import { optimizeStoryImages } from './imageOptimizer';
import { analyzeStoryForOptimization, cleanStoryBoilerplate, type OptimizationDiagnostics } from './htmlOptimizer';

export interface WebAuditIssue {
  category: 'seo' | 'a11y' | 'interactive' | 'perf';
  severity: 'error' | 'warning' | 'info';
  code: string;
  message: string;
  autoFixable: boolean;
}

export interface WebAuditReport {
  score: number;
  ready: boolean;
  issues: WebAuditIssue[];
  diagnostics: OptimizationDiagnostics;
  buttonCount: number;
  formCount: number;
  contrastRatio: number;
}

export function runWebAudit(story: StoryMap): WebAuditReport {
  const issues: WebAuditIssue[] = [];
  const pages = story.pages || [];
  const maps = story.maps || [];
  const tok = extractProjectThemeTokens(story);
  const contrastRatio = Number(measureColorContrast(tok.textColor, tok.pageBackground).toFixed(2));
  const diagnostics = analyzeStoryForOptimization(story);

  if (!(story.title || '').trim()) {
    issues.push({ category: 'seo', severity: 'error', code: 'SEO_NO_TITLE', message: 'Titre SEO manquant sur la Page Web.', autoFixable: true });
  }
  if (!(story.subtitle || '').trim()) {
    issues.push({ category: 'seo', severity: 'warning', code: 'SEO_NO_DESC', message: 'Sous-titre / méta-description SEO vide.', autoFixable: true });
  }
  if (contrastRatio < 4.5) {
    issues.push({ category: 'a11y', severity: 'warning', code: 'WCAG_CONTRAST', message: `Contraste texte/fond faible (${contrastRatio}:1, recommandé >= 4.5:1).`, autoFixable: false });
  }

  let buttonCount = 0;
  let formCount = 0;
  let hasTitleBlock = Boolean(story.hero?.enabled);

  const allBlocks = pages.flatMap((p) => p.blocks || []);
  const hasAnyForm = allBlocks.some((b) => b.type === 'form');

  pages.forEach((page, pIdx) => {
    (page.blocks || []).forEach((b) => {
      if (b.type === 'title') hasTitleBlock = true;
      if (b.type === 'image' && !String(b.data?.alt || '').trim()) {
        issues.push({ category: 'a11y', severity: 'warning', code: 'IMG_NO_ALT', message: `Page ${pIdx + 1} : image sans attribut alternatif (alt).`, autoFixable: true });
      }
      if (b.type === 'button' || b.type === 'hero-nav') {
        buttonCount++;
        const trig = String(b.data?.triggerType || (b.data?.url ? 'url' : 'map'));
        if (trig === 'url' && (!b.data?.url || String(b.data.url).trim() === '#')) {
          issues.push({ category: 'interactive', severity: 'error', code: 'BTN_BAD_URL', message: `Page ${pIdx + 1} : bouton lien sans URL cible valide.`, autoFixable: false });
        } else if (trig === 'page' && Number(b.data?.targetPageIndex || 0) >= pages.length) {
          issues.push({ category: 'interactive', severity: 'warning', code: 'BTN_BAD_PAGE', message: `Page ${pIdx + 1} : bouton pointe vers une page inexistante.`, autoFixable: true });
        } else if (trig === 'map') {
          const mid = b.binding?.mapId || (b.data?.mapId as string);
          if (mid && !maps.some((m) => m.id === mid)) {
            issues.push({ category: 'interactive', severity: 'warning', code: 'BTN_BAD_MAP', message: `Page ${pIdx + 1} : bouton relié à une carte supprimée.`, autoFixable: maps.length > 0 });
          }
        } else if (trig === 'prefill-form' && !hasAnyForm) {
          issues.push({ category: 'interactive', severity: 'warning', code: 'BTN_NO_FORM', message: `Page ${pIdx + 1} : bouton « Pré-remplir formulaire » sans formulaire présent.`, autoFixable: false });
        }
      }
      if (b.type === 'form') {
        formCount++;
        const ep = String(b.data?.endpointUrl || '');
        if (!ep || ep.includes('exemple-client')) {
          issues.push({ category: 'interactive', severity: 'warning', code: 'FORM_PLACEHOLDER', message: `Page ${pIdx + 1} : formulaire client encore connecté à l'URL d'exemple.`, autoFixable: false });
        }
      }
    });
  });

  if (!hasTitleBlock) {
    issues.push({ category: 'seo', severity: 'info', code: 'NO_H1', message: 'Aucun bloc Titre H1 détecté sur la Page Web.', autoFixable: false });
  }
  if (diagnostics.duplicateImages > 0) {
    issues.push({ category: 'perf', severity: 'info', code: 'DUP_MEDIA', message: `${diagnostics.duplicateImages} média(s) base64 en double factorisables à l'export.`, autoFixable: true });
  }
  if (diagnostics.heavyImages > 0) {
    issues.push({ category: 'perf', severity: 'warning', code: 'HEAVY_MEDIA', message: `${diagnostics.heavyImages} image(s) > 450 Ko ralentissent le chargement web.`, autoFixable: true });
  }
  if (diagnostics.emptyOrBoilerplateBlocks > 0) {
    issues.push({ category: 'perf', severity: 'info', code: 'EMPTY_BLOCKS', message: `${diagnostics.emptyOrBoilerplateBlocks} bloc(s) vide(s) ou texte(s) modèle(s) résiduel(s).`, autoFixable: true });
  }

  const penalty = issues.reduce((acc, it) => acc + (it.severity === 'error' ? 18 : it.severity === 'warning' ? 8 : 3), 0);
  const score = Math.max(10, Math.min(100, 100 - penalty));
  return { score, ready: !issues.some((i) => i.severity === 'error'), issues, diagnostics, buttonCount, formCount, contrastRatio };
}

/** Applique les améliorations automatiques spécialisées Page Web */
export async function applyWebImprovements(
  story: StoryMap,
  options: { compressImages?: boolean; cleanBoilerplate?: boolean } = {}
): Promise<{ story: StoryMap; appliedActions: string[] }> {
  const appliedActions: string[] = [];
  let working: StoryMap = { ...story };
  if (working.mode === 'rich-document' && working.format !== 'responsive') {
    working.format = 'responsive';
    appliedActions.push('Mise en page calibrée en mode Responsive naturel');
  }

  if (!(working.title || '').trim()) {
    working.title = 'Page Web Interactive';
    appliedActions.push('Titre par défaut ajouté pour le SEO');
  }
  if (!(working.subtitle || '').trim()) {
    working.subtitle = `${working.title} — Page web cartographique interactive`;
    appliedActions.push('Méta-description SEO générée depuis le titre');
  }

  if (options.cleanBoilerplate !== false) {
    const cleaned = cleanStoryBoilerplate(working);
    if (cleaned.removedCount > 0) {
      working = cleaned.story;
      appliedActions.push(`${cleaned.removedCount} bloc(s) vide(s)/modèle(s) supprimé(s)`);
    }
  }

  const pages = working.pages || [];
  const maps = working.maps || [];
  let fixedAlt = 0, fixedBtn = 0;

  working.pages = pages.map((p, pIdx) => ({
    ...p,
    layout: { ...p.layout, format: working.mode === 'rich-document' ? 'responsive' : p.layout?.format },
    blocks: (p.blocks || []).map((b): Block => {
      if (b.type === 'image' && !String(b.data?.alt || '').trim()) {
        const plainCap = String(b.data?.caption || '').replace(/<[^>]+>/g, '').trim();
        fixedAlt++;
        return { ...b, data: { ...b.data, alt: plainCap || `Illustration ${p.title || `page ${pIdx + 1}`}` } };
      }
      if (b.type === 'button' || b.type === 'hero-nav') {
        const trig = String(b.data?.triggerType || '');
        if (trig === 'page' && Number(b.data?.targetPageIndex || 0) >= pages.length) {
          fixedBtn++;
          return { ...b, data: { ...b.data, targetPageIndex: Math.max(0, pages.length - 1) } };
        }
        if (trig === 'map' && b.binding?.mapId && !maps.some((m) => m.id === b.binding?.mapId) && maps[0]) {
          fixedBtn++;
          return { ...b, binding: { ...b.binding, mapId: maps[0].id } };
        }
      }
      return b;
    }),
  }));

  if (fixedAlt > 0) appliedActions.push(`${fixedAlt} attribut(s) alt complété(s) pour l'accessibilité`);
  if (fixedBtn > 0) appliedActions.push(`${fixedBtn} bouton(s) d'action recalibré(s)`);

  if (options.compressImages !== false) {
    const comp = await optimizeStoryImages(working, { maxDim: 1600, quality: 0.84 });
    if (comp.compressedCount > 0) {
      working = comp.story;
      appliedActions.push(`${comp.compressedCount} image(s) optimisée(s) pour le Web (-${Math.round(comp.savedBytes / 1024)} Ko)`);
    }
  }

  working.modified = Date.now();
  return { story: working, appliedActions };
}

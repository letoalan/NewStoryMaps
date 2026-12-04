/**
 * StoryMap — Fonctions d'export optimisé (HTML mono-fichier & Site statique modulaire AFE ZIP)
 */

import type { StoryMap } from '../types/story';
import { createZip } from './zip';
import { generateStandaloneHTML } from './publish';
import { generateDocumentHTML } from './publishDocument';
import { optimizeStoryImages } from './imageOptimizer';
import { cleanStoryBoilerplate, optimizeStandaloneHTML, type OptimizationReport } from './htmlOptimizer';
import { buildAfeStaticSiteBundle, type AfeBundleOptions, type AfeBundleResult } from './afeBundleBuilder';

export interface StandaloneExportOptions {
  compressImages?: boolean;
  cleanBoilerplate?: boolean;
  imageMaxDim?: number;
}

function slugOf(story: StoryMap): string {
  return (story.title || 'storymap').toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'storymap';
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Exporte un HTML autonome après compression d'images, nettoyage des textes modèles et déduplication AFE */
export async function exportOptimizedStandaloneHTML(
  story: StoryMap,
  options: StandaloneExportOptions = {}
): Promise<OptimizationReport> {
  let working = story;
  if (options.compressImages !== false) {
    working = (await optimizeStoryImages(working, { maxDim: options.imageMaxDim ?? 1600 })).story;
  }
  if (options.cleanBoilerplate !== false) {
    working = cleanStoryBoilerplate(working).story;
  }
  const raw = (working.mode === 'rich-document' || working.mode === 'brochure')
    ? generateDocumentHTML(working)
    : generateStandaloneHTML(working);
  const { html, report } = optimizeStandaloneHTML(raw);
  triggerDownload(new Blob([html], { type: 'text/html;charset=utf-8' }), `${slugOf(story)}.html`);
  return report;
}

/** Exporte le site statique modulaire AFE complet en ZIP (assets/, css/, js/, wiki/, <= maxLines) */
export async function exportStoryToAfeZip(
  story: StoryMap,
  options: AfeBundleOptions = {}
): Promise<AfeBundleResult> {
  const result = await buildAfeStaticSiteBundle(story, options);
  const slug = slugOf(story);
  const zipBlob = await createZip(result.entries.map((e) => ({ name: `${slug}/${e.name}`, data: e.data })));
  triggerDownload(zipBlob, `${slug}-afe.zip`);
  return result;
}

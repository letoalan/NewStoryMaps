/**
 * StoryMap — Citation & attribution des ressources externes (Logo, Photo, Vidéo via lien web)
 */

import { escapeAttr, sanitizeHTML, sanitizeSafeUrl } from './sanitize';

/** Extrait un domaine lisible depuis une URL web pour suggestion ou libellé */
export function extractDomainLabel(url?: string): string {
  const safe = sanitizeSafeUrl(url);
  if (!safe || safe.startsWith('data:')) return '';
  try {
    return new URL(safe).hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

/** Combine proprement la citation du média Hero (photo/vidéo) et celle du logo */
export function mergeHeroCredits(mediaCredit?: string, logoCredit?: string): string {
  const parts: string[] = [];
  const mc = (mediaCredit || '').trim();
  const lc = (logoCredit || '').trim();
  if (mc) parts.push(mc);
  if (lc && lc !== mc) parts.push(`Logo : ${lc}`);
  return parts.join(' · ');
}

/** Formate en HTML sûr la citation d'une ressource externe (crédit texte + lien source optionnel) */
export function formatExternalCitationHtml(opts: {
  credit?: string;
  sourceUrl?: string;
  mediaUrl?: string;
}): string {
  const rawCredit = (opts.credit || '').trim();
  const safeSource = sanitizeSafeUrl(opts.sourceUrl || '');
  const domain = extractDomainLabel(safeSource || opts.mediaUrl);
  if (!rawCredit && !safeSource) return '';
  const textPart = rawCredit ? sanitizeHTML(rawCredit) : escapeAttr(domain || 'Source externe');
  if (safeSource) {
    return `<a href="${safeSource}" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:underline;">${textPart}</a>`;
  }
  return textPart;
}

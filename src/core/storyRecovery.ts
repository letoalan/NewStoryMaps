/**
 * StoryMap — Outil de diagnostic, réparation et récupération de sauvegardes JSON / HTML
 */

import type { StoryMap } from '../types/story';
import type { GraphicCharterDoc } from '../types/graphicCharter';
import { createNewStory } from './defaults';
import { parseStoryJSON } from './io';
import { extractStoryFromHTML } from './publish';
import { optimizeStoryImages } from './imageOptimizer';

export interface RecoveryResult {
  story: StoryMap;
  originalBytes: number;
  recoveredBytes: number;
  fixes: string[];
  warnings: string[];
  recoveredFromMalformedJson: boolean;
}

function repairTruncatedJson(input: string): string {
  let s = input.replace(/^\uFEFF/, '').replace(/\0/g, '').trim();
  s = s.replace(/,\s*([}\]])/g, '$1');
  const stack: string[] = [];
  let inStr = false, esc = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (esc) { esc = false; continue; }
    if (ch === '\\' && inStr) { esc = true; continue; }
    if (ch === '"') { inStr = !inStr; continue; }
    if (inStr) continue;
    if (ch === '{') stack.push('}');
    else if (ch === '[') stack.push(']');
    else if ((ch === '}' || ch === ']') && stack.length > 0 && stack[stack.length - 1] === ch) stack.pop();
  }
  if (inStr) s += '"';
  s = s.replace(/,\s*$/, '');
  while (stack.length > 0) s += stack.pop();
  return s.replace(/,\s*([}\]])/g, '$1');
}

function parseRawObject(rawText: string): { obj: Record<string, unknown>; malformed: boolean; notes: string[] } {
  const notes: string[] = [];
  const trimmed = rawText.replace(/^\uFEFF/, '').trim();
  if (trimmed.startsWith('<!') || trimmed.startsWith('<html') || trimmed.includes('id="storymap-data"')) {
    const extracted = extractStoryFromHTML(trimmed);
    notes.push('Données extraites depuis un export HTML autonome.');
    return { obj: extracted as unknown as Record<string, unknown>, malformed: false, notes };
  }
  try {
    return { obj: JSON.parse(trimmed), malformed: false, notes };
  } catch {
    const cleaned = repairTruncatedJson(trimmed);
    try {
      notes.push('Syntaxe JSON réparée (virgules traînantes ou fichier tronqué refermé).');
      return { obj: JSON.parse(cleaned), malformed: true, notes };
    } catch (e) {
      throw new Error(`Impossible de réparer ce fichier JSON : ${(e as Error).message}`);
    }
  }
}

function cleanCharterBloat(charter: GraphicCharterDoc, fixes: string[]): GraphicCharterDoc {
  const copy: GraphicCharterDoc = { ...charter };
  let removedDupes = 0;
  if (copy.example && (copy.example as any).photo?.dataUrl) {
    const { photo: _p, ...restEx } = copy.example as any;
    copy.example = restEx;
    removedDupes++;
  }
  if (copy.variants) {
    const nextVars: Record<string, GraphicCharterDoc | undefined> = {};
    for (const k of ['light', 'dark', 'colored'] as const) {
      const v = copy.variants[k];
      if (!v) continue;
      const nv: any = { ...v };
      if (nv.logo) { delete nv.logo; removedDupes++; }
      if (nv.example?.photo?.dataUrl) { const { photo: _p, ...rex } = nv.example; nv.example = rex; removedDupes++; }
      nextVars[k] = nv;
    }
    copy.variants = nextVars as GraphicCharterDoc['variants'];
  }
  if (removedDupes > 0) {
    fixes.push(`Charte graphique dédupliquée (${removedDupes} copie(s) redondante(s) de logos/aperçus retirée(s)).`);
  }
  return copy;
}

export function recoverStoryFromRawText(rawText: string, fileName = 'sauvegarde.json'): RecoveryResult {
  const originalBytes = rawText.length;
  const fixes: string[] = [];
  const warnings: string[] = [];
  const { obj, malformed, notes } = parseRawObject(rawText);
  fixes.push(...notes);

  let story: StoryMap;
  try {
    story = parseStoryJSON(JSON.stringify(obj));
  } catch {
    const base = createNewStory(typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : fileName.replace(/\.(storymap\.)?json$/i, ''));
    story = { ...base, ...(obj as Partial<StoryMap>), id: typeof obj.id === 'string' && obj.id ? obj.id : base.id, version: '2.0.0' };
    fixes.push('Structure minimale reconstruite à partir d’une sauvegarde incomplète.');
  }

  if (story.schemaVersion !== 2) { story.schemaVersion = 2; fixes.push('Numéro de schéma normalisé (schemaVersion: 2).'); }
  if (typeof story.title === 'string' && story.title !== story.title.trim()) { story.title = story.title.trim(); fixes.push('Espaces superflus retirés du titre.'); }

  const trimProps = (objRef: any, keys: string[]): boolean => {
    if (!objRef) return false;
    let changed = false;
    for (const k of keys) { if (typeof objRef[k] === 'string' && objRef[k] !== objRef[k].trim()) { objRef[k] = objRef[k].trim(); changed = true; } }
    return changed;
  };
  const fA = trimProps(story.appearance, ['font', 'headingFont', 'bodyFont']);
  const fT = trimProps(story.themeTokens, ['headingFont', 'bodyFont', 'fontTitle', 'fontBody']);
  const fB = trimProps(story.brand, ['primaryFont', 'secondaryFont', 'fontTitle', 'fontBody']);
  const fCh = trimProps(story.graphicCharter?.typography?.heading, ['family']);
  const fCb = trimProps(story.graphicCharter?.typography?.body, ['family']);
  if (fA || fT || fB || fCh || fCb) fixes.push('Noms de polices nettoyés (espaces parasites supprimés).');

  if (story.graphicCharter) story.graphicCharter = cleanCharterBloat(story.graphicCharter, fixes);

  const primaryLogo = story.brand?.logo || story.themeTokens?.logo || story.hero?.logoUrl;
  if (primaryLogo && primaryLogo.startsWith('data:image/') && primaryLogo.length > 500_000) {
    warnings.push(`Logo très lourd (${(primaryLogo.length / 1024 / 1024).toFixed(2)} Mo) : activez la compression des médias pour un fichier fluide.`);
  }
  if (story.hero?.enabled && story.hero.mediaType === 'photo' && story.hero.mediaUrl && !story.hero.posterUrl) {
    story.hero = { ...story.hero, posterUrl: story.hero.mediaUrl };
    fixes.push('posterUrl du Hero complété depuis l’image principale.');
  }

  const mapIds = new Set((story.maps || []).map((m) => m.id));
  let fixedBlocks = 0;
  if (Array.isArray(story.pages)) {
    story.pages = story.pages.map((p) => ({
      ...p,
      blocks: (p.blocks || []).map((b) => {
        const nb = { ...b, x: Math.max(0, Number(b.x) || 0), y: Math.max(0, Number(b.y) || 0), w: Math.max(1, Number(b.w) || 1), h: Math.max(1, Number(b.h) || 1), data: { ...(b.data || {}) } };
        if (nb.x !== b.x || nb.y !== b.y || nb.w !== b.w || nb.h !== b.h) fixedBlocks++;
        const mid = nb.data.mapId as string | undefined;
        if (mid && mapIds.size > 0 && !mapIds.has(mid)) { nb.data.mapId = story.maps![0].id; fixedBlocks++; }
        return nb;
      }),
    }));
  }
  if (fixedBlocks > 0) fixes.push(`${fixedBlocks} bloc(s) recalibré(s) (coordonnées ou référence carte).`);

  const recoveredBytes = JSON.stringify(story).length;
  return { story, originalBytes, recoveredBytes, fixes, warnings, recoveredFromMalformedJson: malformed };
}

async function shrinkLargePngLogo(dataUrl: string, maxDim = 512): Promise<string> {
  if (typeof document === 'undefined' || !dataUrl.startsWith('data:image/')) return dataUrl;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const sc = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * sc)); c.height = Math.max(1, Math.round(img.height * sc));
      const ctx = c.getContext('2d'); if (!ctx) { resolve(dataUrl); return; }
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const out = c.toDataURL('image/png'); resolve(out.length < dataUrl.length ? out : dataUrl);
    };
    img.onerror = () => resolve(dataUrl); img.src = dataUrl;
  });
}

/** Compression navigateur des images & logos PNG surdimensionnés d'une sauvegarde récupérée */
export async function optimizeRecoveredMediaInBrowser(story: StoryMap): Promise<{ story: StoryMap; savedBytes: number }> {
  const before = JSON.stringify(story).length;
  const imgOpt = await optimizeStoryImages(story, { maxDim: 1600, quality: 0.84 });
  const working: StoryMap = JSON.parse(JSON.stringify(imgOpt.story));
  const cache = new Map<string, string>();
  const shrink = async (u?: string | null) => {
    if (!u || !u.startsWith('data:image/') || u.length < 180_000) return u || undefined;
    if (cache.has(u)) return cache.get(u)!;
    const res = await shrinkLargePngLogo(u, 512);
    cache.set(u, res);
    return res;
  };
  if (working.brand?.logo) working.brand.logo = await shrink(working.brand.logo);
  if (working.themeTokens?.logo) working.themeTokens.logo = await shrink(working.themeTokens.logo);
  if (working.hero?.logoUrl) working.hero.logoUrl = await shrink(working.hero.logoUrl);
  if (working.graphicCharter?.logo?.variants) {
    const lv = working.graphicCharter.logo.variants;
    if (lv.primary) lv.primary = (await shrink(lv.primary)) || null;
    if (lv.light) lv.light = (await shrink(lv.light)) || null;
    if (lv.dark) lv.dark = (await shrink(lv.dark)) || null;
  }
  const after = JSON.stringify(working).length;
  return { story: working, savedBytes: Math.max(0, before - after) };
}

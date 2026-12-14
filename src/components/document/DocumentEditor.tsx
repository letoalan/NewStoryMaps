/**
 * StoryMap — Atelier d'édition documentaire & intégration carte (P2 / P3 / N1 / N2 / N3)
 */

import React, { useState } from 'react';
import { useStory } from '../../context/StoryContext';
import { PageGrid } from './PageGrid';
import { BrochureFormatBar } from './BrochureFormatBar';
import { PageFormat } from '../../types/grid';
import { getGridDimensions, refitBlocksDetailed } from '../../core/grid';
import { buildBrochurePdfStoryPatch } from '../../core/pdfPageFormats';
import { PAGE_STRUCTURAL_TEMPLATES, previewStructuralTemplate } from '../../core/layoutTemplates';
import { Page, Block, NarrativeBinding, ProjectMap } from '../../types/project';
import { createDefaultProjectMap, validateNarrativeBindings } from '../../core/mapScene';
import { DEFAULT_THEME_TOKENS, extractProjectThemeTokens, isDarkColor } from '../../core/themeResolver';
import { MapStudioModal } from '../dialogs/MapStudioModal';
import { BindingPickerModal } from '../dialogs/BindingPickerModal';
import { ShareModal } from '../dialogs/ShareModal';
import { BrochureModal } from '../dialogs/BrochureModal';
import { WebFinalizerModal } from '../dialogs/WebFinalizerModal';
import { SettingsModal } from '../dialogs/SettingsModal';
import { ArrowLeft, Save, Plus, Trash2, ChevronLeft, ChevronRight, FileText, Check, AlertCircle, Map, Play, Share2, Printer, Palette, LayoutTemplate, Undo2, Redo2, Globe, ArrowUp, ArrowDown } from 'lucide-react';

const remapPageTargets = (blocks: Block[], mapIdx: (oldIdx: number) => number): Block[] =>
  blocks.map((b) => {
    const trig = (b.data?.triggerType as string | undefined) || (b.type === 'hero-nav' ? 'page' : '');
    const act = b.data?.targetPageAction as string | undefined;
    const t = b.data?.targetPageIndex;
    if (trig !== 'page' || act === 'next' || act === 'prev' || typeof t !== 'number') return b;
    return { ...b, data: { ...b.data, targetPageIndex: mapIdx(t) } };
  });

const DEFAULT_PAGE_TITLE_RE = /^Page \d+$/;

export const DocumentEditor: React.FC<{ onBack: () => void; onPlay?: () => void }> = ({ onBack, onPlay }) => {
  const { story, updateStory, saveStatus, flushSave, undo, redo, canUndo, canRedo } = useStory();
  const [currentPageIndex, setCurrentPageIndex] = useState<number>(0);
  const [isMapStudioOpen, setIsMapStudioOpen] = useState(false), [isShareOpen, setIsShareOpen] = useState(false);
  const [isBrochureOpen, setIsBrochureOpen] = useState(false), [isWebFinalizerOpen, setIsWebFinalizerOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false), [pendingTemplateId, setPendingTemplateId] = useState<string | null>(null);
  const [bindingBlock, setBindingBlock] = useState<Block | null>(null);
  const [previewWidth, setPreviewWidth] = useState<number | undefined>(undefined);

  if (!story) return null;

  const tok = extractProjectThemeTokens(story), isDark = isDarkColor(tok.pageBackground);
  const maps: ProjectMap[] = story.maps && story.maps.length > 0 ? story.maps : [createDefaultProjectMap(undefined, undefined, tok.primaryColor)];
  const pages: Page[] = story.pages && story.pages.length > 0 ? story.pages : [{
    id: 'page-1', title: '',
    layout: { format: story.format || 'a4-portrait', gridColumns: 6, gridRows: 8, marginMm: 15 },
    blocks: [{ id: 'b1', type: 'title', x: 0, y: 0, w: story.hero?.enabled ? getGridDimensions(story.format || 'a4-portrait').cols : 4, h: 1, data: { text: story.title, level: 1 } }],
  }];

  const safeIndex = Math.min(Math.max(0, currentPageIndex), pages.length - 1);
  const currentPage = pages[safeIndex];
  const currentFormat: PageFormat = currentPage.layout.format || story.format || 'a4-portrait';
  const activePreview = pendingTemplateId ? previewStructuralTemplate(currentPage, pendingTemplateId, currentFormat) : null;
  const displayedPage = activePreview ? activePreview.previewPage : currentPage;
  const handleUpdateCurrentBlocks = (newBlocks: Block[]) => { setPendingTemplateId(null); updateStory({ pages: pages.map((p, idx) => (idx === safeIndex ? { ...p, blocks: newBlocks } : p)) }); };

  const applyPendingTemplate = () => {
    if (!activePreview) return;
    const dims = getGridDimensions(currentFormat);
    let overflow = [...activePreview.overflowBlocks];
    const updated = pages.map((p, idx) => (idx === safeIndex ? activePreview.previewPage : p));
    const spillPages: Page[] = []; let sIdx = 1;
    while (overflow.length > 0) {
      const r = refitBlocksDetailed(overflow, dims.cols, dims.rows);
      if (r.placed.length === 0) break;
      spillPages.push({ id: `page-${Date.now()}-tpl-${sIdx}`, title: 'Suite (modèle)', layout: { format: currentFormat, gridColumns: dims.cols, gridRows: dims.rows, marginMm: dims.marginMm }, blocks: r.placed });
      overflow = r.unplaced; sIdx++;
    }
    setPendingTemplateId(null);
    updateStory({ pages: [...updated, ...spillPages] });
  };

  const handleFormatChange = (fmt: PageFormat) => {
    const dims = getGridDimensions(fmt);
    let overflowBlocks: Block[] = [];
    const updated = pages.map((p) => {
      const res = refitBlocksDetailed(p.blocks || [], dims.cols, dims.rows);
      if (res.unplaced.length > 0) overflowBlocks = overflowBlocks.concat(res.unplaced);
      return { ...p, layout: { ...p.layout, format: fmt, gridColumns: dims.cols, gridRows: dims.rows, marginMm: dims.marginMm }, blocks: res.placed };
    });
    const spillPages: Page[] = [];
    let spillIdx = 1;
    while (overflowBlocks.length > 0) {
      const spillRes = refitBlocksDetailed(overflowBlocks, dims.cols, dims.rows);
      if (spillRes.placed.length === 0) break;
      spillPages.push({
        id: `page-${Date.now()}-spill-${spillIdx}`, title: 'Suite (débordement)',
        layout: { format: fmt, gridColumns: dims.cols, gridRows: dims.rows, marginMm: dims.marginMm }, blocks: spillRes.placed,
      });
      overflowBlocks = spillRes.unplaced;
      spillIdx++;
    }
    updateStory({ format: fmt, pages: [...updated, ...spillPages] });
  };

  const handleAddPage = () => {
    const dims = getGridDimensions(currentFormat);
    const newPage: Page = {
      id: `page-${Date.now()}`, title: '',
      layout: { format: currentFormat, gridColumns: dims.cols, gridRows: dims.rows, marginMm: dims.marginMm }, blocks: [],
    };
    updateStory({ pages: [...pages, newPage] });
    setCurrentPageIndex(pages.length);
  };

  const handleMovePage = (from: number, to: number) => {
    if (from === to || to < 0 || to >= pages.length) return;
    const order = pages.map((_, i) => i);
    const [moved] = order.splice(from, 1);
    order.splice(to, 0, moved);
    const remap = new Map<number, number>();
    order.forEach((oldIdx, newIdx) => { remap.set(oldIdx, newIdx); });
    const next: Page[] = order.map((oldIdx) => {
      const p = pages[oldIdx];
      return {
        ...p,
        title: DEFAULT_PAGE_TITLE_RE.test((p.title || '').trim()) ? '' : p.title,
        blocks: remapPageTargets(p.blocks || [], (t) => remap.get(t) ?? t),
      };
    });
    setPendingTemplateId(null);
    updateStory({ pages: next });
    setCurrentPageIndex(to);
  };

  const handleDeletePage = () => {
    if (pages.length <= 1) return;
    const del = safeIndex;
    const mapIdx = (t: number) => (t === del ? Math.max(0, del - 1) : t > del ? t - 1 : t);
    const next: Page[] = pages
      .filter((_, idx) => idx !== del)
      .map((p) => ({ ...p, blocks: remapPageTargets(p.blocks || [], mapIdx) }));
    updateStory({ pages: next });
    setCurrentPageIndex(Math.max(0, del - 1));
  };
  const handleSaveBinding = (blockId: string, binding?: NarrativeBinding) => {
    updateStory({ pages: pages.map((page) => ({ ...page, blocks: page.blocks.map((b) => (b.id === blockId ? { ...b, binding } : b)) })) });
  };
  const handleUpdateMaps = (updatedMaps: ProjectMap[]) => {
    const validation = validateNarrativeBindings(pages, updatedMaps);
    updateStory({ maps: updatedMaps, pages: validation.cleanPages });
  };

  const activeHero = displayedPage.hero?.enabled ? displayedPage.hero : safeIndex === 0 && story.hero?.enabled ? story.hero : undefined;
  const handleUpdateHero = (patch: Partial<NonNullable<typeof story.hero>>) => {
    if (displayedPage.hero?.enabled) updateStory({ pages: pages.map((p, idx) => (idx === safeIndex ? { ...p, hero: { ...p.hero!, ...patch } } : p)) });
    else if (story.hero) updateStory({ hero: { ...story.hero, ...patch } });
  };
  const handleCornerStyleChange = (cornerStyle: 'rounded' | 'square') => updateStory({ themeTokens: { ...DEFAULT_THEME_TOKENS, ...tok, radiusPx: cornerStyle === 'square' ? 0 : 8 } });

  return (
    <div className="document-editor" style={{ '--charter-primary': tok.primaryColor, '--charter-secondary': tok.secondaryColor, '--charter-text': tok.textColor, '--charter-background': tok.pageBackground, '--charter-surface': tok.surfaceBackground, display: 'flex', flexDirection: 'column', height: '100vh', background: isDark ? '#0b0f19' : 'var(--surface-2)' } as React.CSSProperties}>
      <header style={{ height: '56px', background: 'var(--surface)', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 16px', zIndex: 100 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button className="btn btn-ghost" onClick={async () => { await flushSave(); onBack(); }} title="Retour"><ArrowLeft size={16} /> <span>Retour</span></button>
          <FileText size={18} color="var(--accent)" />
          <input type="text" value={story.title} onChange={(e) => updateStory({ title: e.target.value })} style={{ fontWeight: 600, fontSize: '15px', border: 'none', background: 'transparent', outline: 'none' }} />
          <span className="badge badge-accent" style={{ fontSize: '11px', whiteSpace: 'nowrap', background: tok.primaryColor, color: isDarkColor(tok.primaryColor) ? '#fff' : '#0f172a' }}>{story.mode === 'brochure' ? 'Brochure' : 'Page Web'}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0, background: 'var(--surface-3)', borderRadius: 'var(--r)', padding: '2px 6px' }}>
            <button className="btn btn-ghost btn-icon" disabled={safeIndex <= 0} onClick={() => setCurrentPageIndex((p) => Math.max(0, p - 1))}><ChevronLeft size={16} /></button>
            <span style={{ fontSize: '12px', fontWeight: 600, padding: '0 6px', whiteSpace: 'nowrap' }}>Page {safeIndex + 1} / {pages.length}</span>
            <input type="text" aria-label="Titre de la page" value={displayedPage.title || ''} placeholder={`Page ${safeIndex + 1}`} onChange={(e) => updateStory({ pages: pages.map((p, i) => (i === safeIndex ? { ...p, title: e.target.value } : p)) })} style={{ width: '92px', fontSize: '11px', background: 'transparent', border: 'none', borderBottom: '1px dashed var(--border)', outline: 'none', color: 'inherit', padding: '1px 4px' }} title="Titre de la page (sommaire & menu Page 0)" />
            <button className="btn btn-ghost btn-icon" disabled={safeIndex >= pages.length - 1} onClick={() => setCurrentPageIndex((p) => Math.min(pages.length - 1, p + 1))}><ChevronRight size={16} /></button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', background: 'var(--surface-3)', borderRadius: 'var(--r)', padding: '2px 4px', gap: '2px' }}>
            <button type="button" className="btn btn-ghost btn-icon btn-xs" disabled={!canUndo} onClick={undo} title="Annuler le choix de case ou action (Ctrl+Z)"><Undo2 size={14} /></button>
            <button type="button" className="btn btn-ghost btn-icon btn-xs" disabled={!canRedo} onClick={redo} title="Rétablir (Ctrl+Y)"><Redo2 size={14} /></button>
          </div>
          <button className="btn btn-ghost" onClick={handleAddPage}><Plus size={14} /> <span>Page</span></button>
          {pages.length > 1 && (<>
            <button type="button" className="btn btn-ghost btn-icon" disabled={safeIndex <= 0} onClick={() => handleMovePage(safeIndex, safeIndex - 1)} title="Monter la page"><ArrowUp size={14} /></button>
            <button type="button" className="btn btn-ghost btn-icon" disabled={safeIndex >= pages.length - 1} onClick={() => handleMovePage(safeIndex, safeIndex + 1)} title="Descendre la page"><ArrowDown size={14} /></button>
            <select className="input" aria-label="Déplacer la page vers la position" value={safeIndex} onChange={(e) => handleMovePage(safeIndex, Number(e.target.value))} title="Déplacer la page vers la position…" style={{ height: '30px', fontSize: '12px', padding: '0 6px' }}>
              {pages.map((p, i) => <option key={p.id} value={i}>Position {i + 1}</option>)}
            </select>
            <button className="btn btn-ghost btn-danger" onClick={handleDeletePage}><Trash2 size={14} /></button>
          </>)}
          {story.mode === 'brochure' ? (
            <BrochureFormatBar pdfConfig={story.pdfPageConfig || { preset: 'a4', orientation: currentFormat === 'a4-landscape' ? 'landscape' : 'portrait', marginMm: displayedPage.layout.marginMm ?? 15 }} onChange={(next) => updateStory(buildBrochurePdfStoryPatch(pages, next))} />
          ) : (<>
            <select className="input" value={currentFormat} onChange={(e) => handleFormatChange(e.target.value as PageFormat)} style={{ height: '30px', fontSize: '12px', padding: '0 6px' }}><option value="responsive">Responsive</option><option value="screen-16-9">Écran 16:9</option><option value="a4-portrait">A4 Portrait</option><option value="a4-landscape">A4 Paysage</option></select>
            {currentFormat === 'responsive' && <select className="input" aria-label="Largeur d'aperçu" value={previewWidth ?? ''} onChange={(e) => setPreviewWidth(e.target.value ? Number(e.target.value) : undefined)} style={{ height: '30px', fontSize: '12px', padding: '0 6px' }}><option value="">Écran large (100%)</option><option value="768">Tablette (768px)</option><option value="390">Mobile (390px)</option></select>}
          </>)}
          <select className="input" value={pendingTemplateId || ''} onChange={(e) => setPendingTemplateId(e.target.value || null)} title="Prévisualiser un modèle de structure" style={{ height: '30px', fontSize: '12px', padding: '0 6px' }}>
            <option value="">Structure libre</option>{PAGE_STRUCTURAL_TEMPLATES.map((t) => <option key={t.id} value={t.id}>Modèle : {t.label}</option>)}
          </select>
          <select className="input" aria-label="Style des bords" value={tok.radiusPx === 0 ? 'square' : 'rounded'} onChange={(e) => handleCornerStyleChange(e.target.value as 'rounded' | 'square')} title="Choisir entre bords arrondis et bords carrés" style={{ height: '30px', fontSize: '12px', padding: '0 6px' }}>
            <option value="rounded">Bords arrondis</option><option value="square">Bords carrés</option>
          </select>
          <button className="btn btn-ghost" onClick={() => setIsSettingsOpen(true)} title="Charte, Hero et Véhicules"><Palette size={14} color="var(--accent)" /> <span>Thème</span></button>
          <button className="btn btn-ghost" onClick={() => setIsMapStudioOpen(true)} title="Gérer les scènes cartographiques"><Map size={14} color="var(--accent)" /> <span>Cartes ({maps.length})</span></button>
          {onPlay && <button className="btn btn-ghost" onClick={onPlay} title="Lire / Présenter"><Play size={14} color="var(--accent)" /> <span>Lire</span></button>}
          {story.mode !== 'brochure' && (
            <button className="btn btn-ghost" onClick={() => setIsWebFinalizerOpen(true)} title="Amélioration & finalisation Page Web"><Globe size={14} color="#7e22ce" /> <span>Finaliser Web</span></button>
          )}
          <button className="btn btn-ghost" onClick={() => setIsBrochureOpen(true)} title={story.mode === 'brochure' ? 'Amélioration & finalisation Brochure PDF' : 'Convertir en Brochure PDF'}><Printer size={14} color="#b45309" /> <span>{story.mode === 'brochure' ? 'Finaliser PDF' : 'Brochure PDF'}</span></button>
          <button className="btn btn-ghost" onClick={() => setIsShareOpen(true)} title="Partager"><Share2 size={14} /></button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {saveStatus === 'saved' && <span style={{ fontSize: '12px', color: 'var(--success)', display: 'flex', alignItems: 'center', gap: '4px' }}><Check size={14} /></span>}
          {saveStatus === 'error' && <span style={{ fontSize: '12px', color: 'var(--danger)' }}><AlertCircle size={14} /></span>}
          <button className="btn btn-primary" onClick={flushSave}><Save size={15} /> <span>Enregistrer</span></button>
        </div>
      </header>

      {activePreview && (
        <div style={{ background: '#eff6ff', borderBottom: '1px solid #bfdbfe', padding: '8px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px', color: '#1e3a8a' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><LayoutTemplate size={15} /> Aperçu du modèle structurel ({activePreview.displacedCount} bloc(s) repositionné(s), {activePreview.preservedCount} bloc(s) conservé(s), 0 supprimé).</span>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="btn btn-ghost btn-xs" onClick={() => setPendingTemplateId(null)}>Annuler l’aperçu</button>
            <button type="button" className="btn btn-primary btn-xs" onClick={applyPendingTemplate}>Appliquer la structure</button>
          </div>
        </div>
      )}

      <main style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '28px 16px', background: isDark ? '#0b0f19' : undefined }}>
        <PageGrid format={currentFormat} blocks={displayedPage.blocks || []} onChangeBlocks={handleUpdateCurrentBlocks} onOpenBinding={(b) => setBindingBlock(b)} story={story} page={displayedPage} hero={activeHero} onUpdateHero={handleUpdateHero} mode={story.mode} outputProfile="editor" viewportWidthPx={previewWidth} />
      </main>

      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} /><MapStudioModal isOpen={isMapStudioOpen} maps={maps} onClose={() => setIsMapStudioOpen(false)} onUpdateMaps={handleUpdateMaps} /><BindingPickerModal isOpen={!!bindingBlock} block={bindingBlock} maps={maps} onClose={() => setBindingBlock(null)} onSaveBinding={handleSaveBinding} />
      <BrochureModal isOpen={isBrochureOpen} onClose={() => setIsBrochureOpen(false)} /><WebFinalizerModal isOpen={isWebFinalizerOpen} onClose={() => setIsWebFinalizerOpen(false)} /><ShareModal isOpen={isShareOpen} onClose={() => setIsShareOpen(false)} />
    </div>
  );
};

/**
 * StoryMap — Configuration du format de navigation Web & boutons Page 0
 */

import React from 'react';
import type { StoryMap, DocumentNavigationMode } from '../../types/story';

interface WebNavSettingsPanelProps {
  story: StoryMap;
  updateStory: (patch: Partial<StoryMap>) => void;
}

export const WebNavSettingsPanel: React.FC<WebNavSettingsPanelProps> = ({ story, updateStory }) => {
  const nav = story.documentNavigation;
  const mode: DocumentNavigationMode = nav?.mode || 'scroll';
  const patchNav = (patch: Partial<NonNullable<StoryMap['documentNavigation']>>) =>
    updateStory({ documentNavigation: { mode, ...nav, ...patch } });
  const pages = story.pages || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', gridColumn: '1 / -1' }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
        <div>
          <label style={{ fontSize: '11px', fontWeight: 600, display: 'block', marginBottom: '3px' }}>Format de navigation (Page Web HTML)</label>
          <select className="input input-sm" style={{ width: '100%' }} value={mode} onChange={(e) => patchNav({ mode: e.target.value as DocumentNavigationMode })}>
            <option value="scroll">Scroll continu (Hero en Page 1)</option>
            <option value="auto-scroll">Scroll automatique minuté (Hero en Page 1)</option>
            <option value="hero-menu-slides">Page 0 : Hero + Menu diapositive</option>
            <option value="button-only">Boutons dans la grille uniquement</option>
          </select>
        </div>

        {mode === 'auto-scroll' && (
          <div>
            <label style={{ fontSize: '11px', fontWeight: 600, display: 'block', marginBottom: '3px' }}>Intervalle scroll auto (sec)</label>
            <input type="number" min={2} max={60} className="input input-sm" style={{ width: '100%' }} value={nav?.autoScrollIntervalSec ?? 8} onChange={(e) => patchNav({ autoScrollIntervalSec: Math.max(2, Number(e.target.value)) })} />
          </div>
        )}

        {mode === 'hero-menu-slides' && (
          <div>
            <label style={{ fontSize: '11px', fontWeight: 600, display: 'block', marginBottom: '3px' }}>Style des boutons de menu</label>
            <select className="input input-sm" style={{ width: '100%' }} value={nav?.menuStyle || 'pills'} onChange={(e) => patchNav({ menuStyle: e.target.value as 'pills' | 'solid' | 'tabs' })}>
              <option value="pills">Pilules (arrondis)</option>
              <option value="solid">Boutons rectangulaires</option>
              <option value="tabs">Onglets</option>
            </select>
          </div>
        )}
      </div>

      {mode === 'hero-menu-slides' && (
        <div style={{ padding: '8px 10px', borderRadius: '6px', background: 'var(--surface-3)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '11px', fontWeight: 600 }}>Alignement :</span>
              <select className="input input-sm" value={nav?.menuAlign || 'center'} onChange={(e) => patchNav({ menuAlign: e.target.value as 'left' | 'center' | 'right' })}>
                <option value="left">Gauche</option>
                <option value="center">Centré</option>
                <option value="right">Droite</option>
              </select>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', cursor: 'pointer' }}>
              <input type="checkbox" checked={nav?.stickyMenu !== false} onChange={(e) => patchNav({ stickyMenu: e.target.checked })} />
              <span>Barre de boutons fixe en haut au défilement</span>
            </label>
          </div>

          <div>
            <div style={{ fontSize: '11px', fontWeight: 600, marginBottom: '4px' }}>Libellés des boutons de menu (générés depuis les titres de pages) :</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '6px' }}>
              {pages.map((p, idx) => (
                <input
                  key={p.id || idx}
                  type="text"
                  className="input input-sm"
                  aria-label={`Titre du bouton Page ${idx + 1}`}
                  value={p.title || ''}
                  placeholder={`Page ${idx + 1}`}
                  onChange={(e) => updateStory({ pages: pages.map((pg, i) => (i === idx ? { ...pg, title: e.target.value } : pg)) })}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

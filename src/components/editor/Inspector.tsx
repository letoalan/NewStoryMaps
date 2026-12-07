/**
 * StoryMap — Volet latéral droit : Éditeur par blocs de l'étape (titre fixe en haut + grille vierge)
 */

import React, { useState } from 'react';
import { useStory } from '../../context/StoryContext';
import { Block } from '../../types/project';
import { resolveStepBlocks, syncLegacyStepFieldsFromBlocks } from '../../core/stepBlocks';
import { StepBlockGrid } from './StepBlockGrid';
import { VEHICLE_CATALOG } from '../../core/vehicleCatalog';
import { Sliders, Type, MapPin, Navigation, ChevronDown, ChevronUp, LayoutGrid } from 'lucide-react';

export const Inspector: React.FC = () => {
  const { story, activeStepIndex, updateStep } = useStory();
  const [showGeoPanel, setShowGeoPanel] = useState(false);
  const currentStep = story?.steps[activeStepIndex];

  if (!story || !currentStep) return null;

  const stepBlocks = resolveStepBlocks(currentStep);

  const handleBlocksChange = (nextBlocks: Block[]) => {
    const legacy = syncLegacyStepFieldsFromBlocks(nextBlocks);
    updateStep(activeStepIndex, {
      blocks: nextBlocks,
      description: legacy.description,
      media: legacy.media,
    });
  };

  return (
    <aside className="inspector scroll" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div className="panel-head" style={{ borderBottom: '1px solid var(--border)', flexShrink: 0 }}>
        <h2 className="panel-title">
          <Sliders size={15} color="var(--accent)" />
          <span>Étape {activeStepIndex + 1} — Panneau</span>
        </h2>
        <span style={{ fontSize: '11px', color: 'var(--text-3)' }}>{stepBlocks.length} bloc(s)</span>
      </div>

      {/* Titre fixe en haut du panneau */}
      <div style={{ padding: '12px 14px 10px', borderBottom: '1px solid var(--border)', background: 'var(--surface-2)', flexShrink: 0 }}>
        <label className="field-label" style={{ marginBottom: '4px' }}>
          <Type size={13} /> Titre du panneau
        </label>
        <input
          type="text"
          className="input"
          value={currentStep.title}
          onChange={(e) => updateStep(activeStepIndex, { title: e.target.value })}
          placeholder="Titre de l’étape…"
          style={{ fontWeight: 600 }}
        />
      </div>

      {/* Grille vierge / modulaire par blocs */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-2)', display: 'flex', alignItems: 'center', gap: '5px' }}>
            <LayoutGrid size={12} color="var(--accent)" /> Grille du panneau (cliquez sur +)
          </span>
          {stepBlocks.length > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              style={{ fontSize: '10.5px', color: 'var(--text-3)' }}
              onClick={() => handleBlocksChange([])}
              title="Réinitialiser vers une grille vierge"
            >
              Vider la grille
            </button>
          )}
        </div>

        <StepBlockGrid
          story={story}
          blocks={stepBlocks}
          isEditable
          onChangeBlocks={handleBlocksChange}
        />
      </div>

      {/* Accordéon compact Carte, Caméra & Véhicule en pied de panneau */}
      <div style={{ borderTop: '1px solid var(--border)', background: 'var(--surface-2)', flexShrink: 0 }}>
        <button
          type="button"
          onClick={() => setShowGeoPanel((v) => !v)}
          style={{
            width: '100%', padding: '9px 14px', border: 0, background: 'transparent',
            color: 'var(--text)', fontSize: '12px', fontWeight: 600,
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer',
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <MapPin size={13} color="var(--accent)" /> Carte, caméra & véhicule
          </span>
          {showGeoPanel ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
        </button>

        {showGeoPanel && (
          <div style={{ padding: '4px 14px 12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div>
              <label className="field-label" style={{ fontSize: '11px' }}><Navigation size={12} /> Véhicule vers cette étape</label>
              <select
                className="select input-sm" style={{ width: '100%' }}
                value={currentStep.routeAnimation?.vehicle || ''}
                onChange={(e) => updateStep(activeStepIndex, {
                  routeAnimation: e.target.value ? { enabled: true, vehicle: e.target.value as any, loop: false } : undefined,
                })}
              >
                <option value="">Par défaut ({story.routeAnimation?.vehicle || 'aucun'})</option>
                {VEHICLE_CATALOG.filter((v) => v.id !== 'none').map((v) => (
                  <option key={v.id} value={v.id}>{v.emoji} {v.label}</option>
                ))}
              </select>
            </div>

            <div className="field-grid">
              <div>
                <span className="field-hint">Longitude</span>
                <input
                  type="number" step="0.0001" className="input input-sm"
                  value={currentStep.camera.center[0]}
                  onChange={(e) => updateStep(activeStepIndex, { camera: { ...currentStep.camera, center: [parseFloat(e.target.value) || 0, currentStep.camera.center[1]] } })}
                />
              </div>
              <div>
                <span className="field-hint">Latitude</span>
                <input
                  type="number" step="0.0001" className="input input-sm"
                  value={currentStep.camera.center[1]}
                  onChange={(e) => updateStep(activeStepIndex, { camera: { ...currentStep.camera, center: [currentStep.camera.center[0], parseFloat(e.target.value) || 0] } })}
                />
              </div>
            </div>

            <div className="field-grid">
              <div>
                <span className="field-hint">Zoom : {currentStep.camera.zoom.toFixed(1)}</span>
                <input
                  type="range" min="1" max="20" step="0.5" className="range"
                  value={currentStep.camera.zoom}
                  onChange={(e) => updateStep(activeStepIndex, { camera: { ...currentStep.camera, zoom: parseFloat(e.target.value) } })}
                />
              </div>
              <div>
                <span className="field-hint">Inclinaison : {Math.round(currentStep.camera.pitch)}°</span>
                <input
                  type="range" min="0" max="60" step="5" className="range"
                  value={currentStep.camera.pitch}
                  onChange={(e) => updateStep(activeStepIndex, { camera: { ...currentStep.camera, pitch: parseFloat(e.target.value) } })}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

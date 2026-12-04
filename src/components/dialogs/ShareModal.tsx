/**
 * StoryMap — Modal de partage et d'exportation
 */

import React, { useState } from 'react';
import { useStory } from '../../context/StoryContext';
import {
  exportStoryToJSON,
  exportStoryToLegacyV2JSON,
  exportStoryToStandaloneHTML,
  exportStoryToSiteZip,
} from '../../core/io';
import { ShareOptimizerPanel } from './ShareOptimizerPanel';
import { X, Copy, Check, Download, FileCode, Archive } from 'lucide-react';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({ isOpen, onClose }) => {
  const { story } = useStory();
  const [copied, setCopied] = useState(false);
  const [zipping, setZipping] = useState(false);

  if (!isOpen || !story) return null;

  const handleCopyJSON = async () => {
    await navigator.clipboard.writeText(JSON.stringify(story, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleExportZip = async () => {
    try {
      setZipping(true);
      await exportStoryToSiteZip(story);
    } finally {
      setZipping(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1100,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        display: 'grid',
        placeItems: 'center',
        padding: '16px',
      }}
      onClick={onClose}
    >
      <div
        className="dialog-box"
        style={{
          background: 'var(--surface)',
          borderRadius: 'var(--r-lg)',
          width: '100%',
          maxWidth: '520px',
          border: '1px solid var(--border)',
          boxShadow: 'var(--shadow-lg)',
          overflow: 'hidden',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <h2 style={{ fontSize: '16px', fontWeight: 600, margin: 0 }}>Partager & Exporter</h2>
          <button className="btn btn-ghost btn-icon" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: '78vh', overflowY: 'auto' }}>
          <ShareOptimizerPanel story={story} />

          <div>
            <h3 style={{ fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
              Exports rapides standards
            </h3>
            <p style={{ fontSize: '12px', color: 'var(--text-2)', marginBottom: '8px' }}>
              Fichiers consultables directement sans serveur ni dépendance.
            </p>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button className="btn btn-primary" onClick={() => exportStoryToStandaloneHTML(story)}>
                <FileCode size={16} /> HTML autonome
              </button>
              <button className="btn btn-ghost" onClick={handleExportZip} disabled={zipping}>
                <Archive size={16} /> {zipping ? 'Création...' : 'Site web ZIP'}
              </button>
            </div>
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: 0 }} />

          <div>
            <h3 style={{ fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>Données JSON</h3>
            <p style={{ fontSize: '12px', color: 'var(--text-2)', marginBottom: '8px' }}>
              Sauvegardez vos données brutes pour les réimporter ultérieurement.
            </p>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button className="btn btn-ghost" onClick={() => exportStoryToJSON(story)} title="Format JSON moderne (StoryMap 2.0)">
                <Download size={16} /> JSON Standard
              </button>
              <button className="btn btn-ghost" onClick={() => exportStoryToLegacyV2JSON(story)} title="Format JSON historique compatible v1/v2">
                <Download size={16} /> JSON Historique (v2)
              </button>
              <button className="btn btn-ghost" onClick={handleCopyJSON}>
                {copied ? <Check size={16} color="var(--success)" /> : <Copy size={16} />}
                <span>{copied ? 'Copié !' : 'Copier JSON'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

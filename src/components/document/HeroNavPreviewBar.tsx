/**
 * StoryMap — Aperçu React des boutons intégrés à l'intérieur du Hero (mode lecture)
 */

import React from 'react';
import { Block } from '../../types/project';
import { ResolvedVisualStyle } from '../../types/theme';
import { resolveHeroNavLabel } from '../../core/heroNavBlocks';
import { ButtonBlock } from './blocks/ButtonBlock';

interface HeroNavPreviewBarProps {
  navBlocks: Block[];
  visualStyle?: ResolvedVisualStyle;
  pages?: Array<{ title?: string }>;
  curIdx?: number;
}

export const HeroNavPreviewBar: React.FC<HeroNavPreviewBarProps> = ({ navBlocks, visualStyle, pages, curIdx = 0 }) => {
  if (!navBlocks || navBlocks.length === 0) return null;
  return (
    <nav
      className="hero-integrated-nav"
      aria-label="Navigation du Hero"
      style={{
        position: 'relative',
        zIndex: 4,
        width: '100%',
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'center',
        alignItems: 'center',
        gap: '8px',
        marginTop: '12px',
        paddingTop: '10px',
        borderTop: '1px solid rgba(255,255,255,0.22)',
      }}
    >
      {navBlocks.map((b) => (
        <div key={b.id} style={{ flex: '0 1 auto', minWidth: 0, display: 'inline-flex' }}>
          <ButtonBlock
            block={{ ...b, data: { shape: 'pill', ...b.data, label: resolveHeroNavLabel(b, pages, curIdx), size: b.data?.size === 'full' ? 'md' : (b.data?.size || 'md') } }}
            onChange={() => {}}
            isEditable={false}
            visualStyle={visualStyle}
          />
        </div>
      ))}
    </nav>
  );
};

/**
 * StoryMap — Aiguilleur de rendu de bloc documentaire (G07 / G09 / N2)
 */

import React from 'react';
import { Block, ProjectMode } from '../../types/project';
import { ResolvedVisualStyle, HeroConfig } from '../../types/theme';
import { TextBlock } from './blocks/TextBlock';
import { MediaBlock } from './blocks/MediaBlock';
import { TableBlock } from './blocks/TableBlock';
import { MapBlockPreview } from './blocks/MapBlockPreview';
import { ButtonBlock } from './blocks/ButtonBlock';
import { FormBlock } from './blocks/FormBlock';

interface BlockRendererProps {
  block: Block;
  onChange: (patch: Record<string, unknown>) => void;
  isEditable?: boolean;
  visualStyle?: ResolvedVisualStyle;
  hero?: HeroConfig | null;
  onUpdateHero?: (patch: Partial<HeroConfig>) => void;
  subtitle?: string;
  storyTitle?: string;
  mode?: ProjectMode;
  onTriggerAction?: (mapId: string, featureId?: string, action?: string) => void;
  heroBottomNode?: React.ReactNode;
}

export const BlockRenderer: React.FC<BlockRendererProps> = ({
  block,
  onChange,
  isEditable = true,
  visualStyle,
  hero,
  onUpdateHero,
  subtitle,
  storyTitle,
  mode = 'rich-document',
  onTriggerAction,
  heroBottomNode,
}) => {
  if (mode === 'brochure' && (block.type === 'button' || block.type === 'hero-nav' || block.type === 'form')) {
    return null;
  }
  if (['title', 'text', 'callout', 'source', 'legend'].includes(block.type)) {
    return <TextBlock block={block} onChange={onChange} isEditable={isEditable} visualStyle={visualStyle} hero={hero} onUpdateHero={onUpdateHero} subtitle={subtitle} heroBottomNode={heroBottomNode} />;
  }
  if (block.type === 'button' || block.type === 'hero-nav') {
    return <ButtonBlock block={block} onChange={onChange} isEditable={isEditable} visualStyle={visualStyle} onTriggerAction={onTriggerAction} />;
  }
  if (block.type === 'form') {
    return <FormBlock block={block} onChange={onChange} isEditable={isEditable} visualStyle={visualStyle} storyTitle={storyTitle} />;
  }
  if (block.type === 'image' || block.type === 'gallery') {
    return <MediaBlock block={block} onChange={onChange} isEditable={isEditable} visualStyle={visualStyle} />;
  }
  if (block.type === 'table') {
    return <TableBlock block={block} onChange={onChange} isEditable={isEditable} visualStyle={visualStyle} />;
  }
  if (block.type === 'map') {
    return <MapBlockPreview block={block} onChange={onChange} isEditable={isEditable} visualStyle={visualStyle} />;
  }
  return <div style={{ padding: '8px' }}>Bloc {block.type}</div>;
};

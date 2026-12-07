import * as React from 'react';
import type { Components } from './types';
import { PreviewSlot } from './PreviewSlot';

/**
 * A variant's component as `ContentLoading` and `Content` get it: in a `PreviewSlot`,
 * so `CodeHighlighterClient` can keep it mounted across the swap (see `PreviewSlot`).
 * Nothing to slot, nothing returned.
 */
export function toPreviewSlot(variant: string, component: React.ReactNode): React.ReactNode {
  return component == null ? component : React.createElement(PreviewSlot, { variant }, component);
}

/** Each variant's component in its `PreviewSlot` (see `toPreviewSlot`). */
export function toPreviewSlots(components: Components | undefined): Components | undefined {
  if (!components) {
    return components;
  }
  const slots: Components = {};
  for (const [variant, component] of Object.entries(components)) {
    slots[variant] = toPreviewSlot(variant, component);
  }
  return slots;
}

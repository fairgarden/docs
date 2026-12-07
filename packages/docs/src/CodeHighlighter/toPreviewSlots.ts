import * as React from 'react';
import type { Components } from './types';
import { PreviewSlot } from './PreviewSlot';

/**
 * A variant's component as `ContentLoading` and `Content` get it: in a `PreviewSlot`,
 * so `CodeHighlighterClient` can keep it mounted across the swap (see `PreviewSlot`).
 * A falsy one (nothing to show) stays as it is, so a check like `component && …` still works.
 * Keyed by variant, so a `Content` that shows another variant in the same place gets a new
 * slot, and the last variant's component unmounts with its old one.
 */
export function toPreviewSlot(variant: string, component: React.ReactNode): React.ReactNode {
  return component
    ? React.createElement(PreviewSlot, { key: variant, variant }, component)
    : component;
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

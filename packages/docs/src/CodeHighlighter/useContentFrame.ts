'use client';

import * as React from 'react';
import { ContentFrameContext } from './ContentFrameContext';

export interface UseContentFrameResult {
  /**
   * The runtime error of the live preview on show, or `null` when it rendered cleanly
   * (and outside a `ContentFrame`).
   */
  error: string | null;
}

/**
 * For a `ContentFrame`: what belongs beside the preview it renders. The content gets
 * the same error from `useDemo`, but the preview is the frame's to place.
 */
export function useContentFrame(): UseContentFrameResult {
  const frame = React.useContext(ContentFrameContext);
  return { error: frame?.error ?? null };
}

'use client';

import * as React from 'react';
import { ContentFrameContext } from './ContentFrameContext';

export interface UseContentFrameResult {
  /** The demo's variants. */
  variants: string[];
  /** The variant on show: the preview the frame gets, and the code below it. */
  selectedVariant: string;
  /**
   * Shows another variant, as `useCode().selectVariant` does in the content. It does
   * nothing while `loading`.
   */
  selectVariant: (variant: string | null) => void;
  /**
   * Whether the content has yet to load. Until it has, no other variant can be shown:
   * disable a variant control meanwhile.
   */
  loading: boolean;
  /** The runtime error of the live preview on show, or `null` when it rendered cleanly. */
  error: string | null;
  /**
   * Attach to an element in the frame, typically an invisible button beside the
   * preview, for `useDemo().resetFocus` to send the focus back to.
   */
  focusRef: React.RefObject<HTMLButtonElement | null>;
}

/**
 * For a `ContentFrame`: what belongs with the preview it renders. The variants and the
 * selection are the content's (`useCode`), shared here so the frame can offer them
 * beside the preview.
 */
export function useContentFrame(): UseContentFrameResult {
  const frame = React.useContext(ContentFrameContext);
  if (frame === undefined) {
    throw new Error(
      'ContentFrameContext is missing. `useContentFrame` must be used within a `ContentFrame` component.',
    );
  }
  const { variants, selectedVariant, selectVariant, loading, error, focusRef } = frame;
  return { variants, selectedVariant, selectVariant, loading, error, focusRef };
}

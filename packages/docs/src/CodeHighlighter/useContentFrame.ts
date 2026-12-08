'use client';

import * as React from 'react';
import { ContentFrameChannelContext, ContentFrameContext } from './ContentFrameContext';

export interface UseContentFrameResult {
  /** The demo's variants. */
  variants: string[];
  /**
   * The selected variant. The preview shows it at once; the code below shows it once
   * its swap is over, which takes the content's `variantSwapDelay`.
   */
  selectedVariant: string;
  /**
   * Selects another variant, as `useCode().selectVariant` does in the content. It is
   * `undefined` while nothing can: until the content has loaded, and under a content
   * that uses neither `useCode` nor `useDemo`. Disable a variant control meanwhile.
   */
  selectVariant: ((variant: string | null) => void) | undefined;
  /**
   * Whether the selected variant has a preview. The frame's `component` renders nothing
   * when it has none, but is an element all the same: test this to leave out what the
   * frame puts around the preview.
   */
  hasComponent: boolean;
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
  const channel = React.useContext(ContentFrameChannelContext);
  if (frame === undefined || channel === undefined) {
    throw new Error(
      'ContentFrameContext is missing. `useContentFrame` must be used within a `ContentFrame` component.',
    );
  }
  const { variants, selectedVariant, selectVariant, component, error } = frame;
  return {
    variants,
    selectedVariant,
    selectVariant,
    hasComponent: component != null,
    error,
    focusRef: channel.focusRef,
  };
}

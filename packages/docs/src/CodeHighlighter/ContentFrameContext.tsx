'use client';

import * as React from 'react';
import type { ContentFrameReport } from './contentFrameState';

export interface ContentFrameContextType {
  /** The preview of the selected variant, or `null` when it has none. */
  component: React.ReactNode;
  /** The error of that variant's live preview, or `null` when it rendered cleanly. */
  error: string | null;
  /** The demo's variants. */
  variants: string[];
  /** The selected variant. */
  selectedVariant: string;
  /** Selects another variant, or `undefined` while no content can. */
  selectVariant: ((variant: string | null) => void) | undefined;
}

/** What a `ContentFrame` shows, from the `ContentFrameProvider` around it. */
export const ContentFrameContext = React.createContext<ContentFrameContextType | undefined>(
  undefined,
);

/** The highlighter's side of a `ContentFrame`. */
export interface ContentFrameChannel {
  /** For the content: what it shows, or `null` once it has unmounted. */
  report: (content: ContentFrameReport | null) => void;
  /** An element in the frame for `useDemo().resetFocus` to focus. */
  focusRef: React.RefObject<HTMLButtonElement | null>;
}

/**
 * The link from a highlighter to the `ContentFrame` around it. A context of its own,
 * whose value never changes, so the highlighter doesn't render again with every variant
 * and every live preview the frame shows.
 */
export const ContentFrameChannelContext = React.createContext<ContentFrameChannel | undefined>(
  undefined,
);

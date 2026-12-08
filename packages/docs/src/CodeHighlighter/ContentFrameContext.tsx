'use client';

import * as React from 'react';
import type { ContentFrameReport } from './contentFrameState';

export interface ContentFrameContextType {
  /** The preview of the variant on show. */
  component: React.ReactNode;
  /** The error of that variant's live preview, or `null` when it rendered cleanly. */
  error: string | null;
  /** The demo's variants. */
  variants: string[];
  /** The variant on show. */
  selectedVariant: string;
  /** Shows another variant, once the content has loaded. */
  selectVariant: (variant: string | null) => void;
  /** Whether the content has yet to load, so no other variant can be shown. */
  loading: boolean;
  /** An element in the frame for `useDemo().resetFocus` to focus. */
  focusRef: React.RefObject<HTMLButtonElement | null>;
  /** For the content: what it shows, or `null` once it has unmounted. */
  report: (content: ContentFrameReport | null) => void;
}

/** What a `ContentFrame` shows, from the `ContentFrameProvider` around it. */
export const ContentFrameContext = React.createContext<ContentFrameContextType | undefined>(
  undefined,
);

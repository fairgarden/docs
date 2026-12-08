'use client';

import * as React from 'react';

export interface ContentFrameContextType {
  /** The preview of the variant the content shows, or of the initial one before it does. */
  component: React.ReactNode;
  /** The error of that variant's live preview, or `null` when it rendered cleanly. */
  error: string | null;
  /** Tells the frame which variant the content shows. */
  setVariant: (variant: string) => void;
}

/** What a `ContentFrame` shows, from the `ContentFrameProvider` around it. */
export const ContentFrameContext = React.createContext<ContentFrameContextType | undefined>(
  undefined,
);

'use client';

import * as React from 'react';

/** What `CodeHighlighterClient` gives its `PreviewSlot`s: where each variant's slot is. */
export interface PreviewPortals {
  register: (variant: string, slot: HTMLElement) => void;
  unregister: (variant: string, slot: HTMLElement) => void;
}

/**
 * Provided by `CodeHighlighterClient` around its fallback and content, so their
 * `PreviewSlot`s register with it, and reset around the components it renders, so a
 * slot inside one of them never registers with it. `undefined` outside a highlighter.
 */
export const PreviewPortalsContext = React.createContext<PreviewPortals | undefined>(undefined);

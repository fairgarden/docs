'use client';

import * as React from 'react';

/**
 * Whether the nearest `CodeHighlighterClient` shows its `ContentLoading`
 * (`true`) or its `Content` (`false`). `undefined` outside a highlighter.
 */
export const ContentLoadingContext = React.createContext<boolean | undefined>(undefined);

/**
 * Whether the nearest `CodeHighlighter` is showing its loading fallback.
 *
 * The highlighter renders its `ContentLoading` and its `Content` in the same
 * place, so one component given as both stays mounted when the content is
 * ready, keeping its state, where two different components replace each
 * other. That component tells the two apart with this hook: render the parts
 * that need the content's data (and call `useCodeFallback(props)` from the
 * part that draws the loading code) only on its side of the swap.
 *
 * `false` outside a highlighter.
 */
export function useContentLoading(): boolean {
  return React.useContext(ContentLoadingContext) === true;
}

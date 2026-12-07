'use client';

import * as React from 'react';

/**
 * Provided by a `CodeHighlighterClient` to its `ContentLoading`: with
 * `hostContent`, the content to render inside it once ready (`null` before);
 * otherwise `undefined`, so a `ContentLoading` never reads an outer
 * highlighter's. `useCodeFallback` returns it as `content`.
 */
export const HostedContentContext = React.createContext<React.ReactNode | undefined>(undefined);

'use client';

import * as React from 'react';
import { useControlledCode } from '../CodeControllerContext';
import { ContentFrameContext } from './ContentFrameContext';
import { bridgeLiveComponents } from './bridgeLiveComponents';
import type { Components } from './types';

export interface ContentFrameProviderProps {
  /** Each variant's build-time component. */
  components?: Components;
  /** The variant the loading state shows. */
  initialVariant: string;
  /** The `ContentFrame`, around the highlighter. */
  children: React.ReactNode;
}

/**
 * Holds the preview for a `ContentFrame`, above the highlighter, so nothing the
 * highlighter swaps (a streamed fallback, the loading state, the content, a lazily
 * loaded content) has the preview in it. The loading state shows the initial variant;
 * the content then reports the variant it shows (see `useDemo`).
 */
export function ContentFrameProvider(props: ContentFrameProviderProps) {
  const { components, initialVariant, children } = props;
  const [variant, setVariant] = React.useState(initialVariant);
  const controlled = useControlledCode();

  const bridgedComponents = React.useMemo(
    () => bridgeLiveComponents(components, controlled.components),
    [components, controlled.components],
  );
  const component = bridgedComponents?.[variant] ?? null;
  const error = controlled.errors?.[variant] ?? null;

  const value = React.useMemo(() => ({ component, error, setVariant }), [component, error]);
  return <ContentFrameContext.Provider value={value}>{children}</ContentFrameContext.Provider>;
}

/** The preview, as the `component` a `ContentFrame` renders. */
export function ContentFramePreview(): React.ReactNode {
  return React.useContext(ContentFrameContext)?.component ?? null;
}

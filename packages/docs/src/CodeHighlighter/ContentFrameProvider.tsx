'use client';

import * as React from 'react';
import { useControlledCode } from '../CodeControllerContext';
import { ContentFrameChannelContext, ContentFrameContext } from './ContentFrameContext';
import { bridgeLiveComponents } from './bridgeLiveComponents';
import { reduceContentFrameState } from './contentFrameState';
import type { ContentFrameReport, ContentFrameState } from './contentFrameState';
import type { Components } from './types';

export interface ContentFrameProviderProps {
  /** Each variant's build-time component. */
  components?: Components;
  /** The demo's variants. */
  variants: string[];
  /** The variant the loading state shows. */
  initialVariant: string;
  /** The `ContentFrame`, around the highlighter. */
  children: React.ReactNode;
}

/**
 * Holds the preview for a `ContentFrame`, above the highlighter, so nothing the
 * highlighter swaps (a streamed fallback, the loading state, the content, a lazily
 * loaded content) has the preview in it. The variants and the initial variant it is
 * given stand until the content reports the ones it has, the one it has selected, and
 * how to select another (see `useCode`).
 */
export function ContentFrameProvider(props: ContentFrameProviderProps) {
  const { components, variants, initialVariant, children } = props;
  const [state, setState] = React.useState<ContentFrameState>({
    content: null,
    selectable: false,
  });
  const selectVariantRef = React.useRef<ContentFrameReport['selectVariant'] | null>(null);
  const focusRef = React.useRef<HTMLButtonElement | null>(null);
  const controlled = useControlledCode();

  const report = React.useCallback((content: ContentFrameReport | null) => {
    selectVariantRef.current = content ? content.selectVariant : null;
    setState((previous) => reduceContentFrameState(previous, content));
  }, []);
  const selectVariant = React.useCallback((variant: string | null) => {
    selectVariantRef.current?.(variant);
  }, []);

  const bridgedComponents = React.useMemo(
    () => bridgeLiveComponents(components, controlled.components),
    [components, controlled.components],
  );
  const selectedVariant = state.content?.selectedVariant ?? initialVariant;
  const shownVariants = state.content?.variants ?? variants;
  const component = bridgedComponents?.[selectedVariant] ?? null;
  const error = controlled.errors?.[selectedVariant] ?? null;

  const frame = React.useMemo(
    () => ({
      component,
      error,
      variants: shownVariants,
      selectedVariant,
      selectVariant: state.selectable ? selectVariant : undefined,
    }),
    [component, error, shownVariants, selectedVariant, state.selectable, selectVariant],
  );
  const channel = React.useMemo(() => ({ report, focusRef }), [report]);
  return (
    <ContentFrameChannelContext.Provider value={channel}>
      <ContentFrameContext.Provider value={frame}>{children}</ContentFrameContext.Provider>
    </ContentFrameChannelContext.Provider>
  );
}

/** The preview, as the `component` a `ContentFrame` renders. */
export function ContentFramePreview(): React.ReactNode {
  return React.useContext(ContentFrameContext)?.component ?? null;
}

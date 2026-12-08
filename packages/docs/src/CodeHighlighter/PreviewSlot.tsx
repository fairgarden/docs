'use client';

import * as React from 'react';
import { PreviewPortalsContext } from './PreviewPortalsContext';

/**
 * Keeping a demo's preview mounted across the fallback→content swap.
 *
 * `ContentLoading` and `Content` are different components, so the content replaces
 * the loading state, and anything both render mounts again. A variant's component
 * is therefore handed to them in a `PreviewSlot`, and `CodeHighlighterClient`
 * renders the component itself, once, through a portal into a container of its own,
 * which it moves into the slot on the page (see `usePreviewHost`). React keeps a
 * portal's children while their container stays the same node, so the preview keeps
 * its state through the swap. On the server the slot renders the component inline,
 * in the same container markup, so the HTML carries it. A highlighter that never swaps
 * (no fallback, or a skipped one) provides no registry, and its slots render the
 * component inline on the client too, so it hydrates in place.
 *
 * The component's React parent is the highlighter, not the `Content` or
 * `ContentLoading` that places it: providers, error and Suspense boundaries, and
 * React event handlers they put around it don't reach it (the highlighter's own
 * contexts do). The browser mounts it fresh once the page has hydrated, so state in the
 * server's HTML (typed input, scroll, an iframe's page) starts over; that HTML stays in
 * the slot until the component has committed, and a click on it mounts the component at
 * once and lands on the component. Its CSS animations don't start
 * over, there or at the swap (see `carryAnimations`). A component that has already
 * mounted moves into a new slot before the effects around the slot run, but one that
 * mounts with its slot (on hydration, or when the content shows another variant)
 * renders a pass later: effects around the slot find the server's HTML there, or nothing.
 */

const useIsoLayoutEffect = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;

// Slot and container are `<div>`s: a demo is block content, so they go where it goes.
// Inside a `<p>` the browser would end the paragraph at the slot.
const SLOT_ATTRIBUTE = 'data-preview-slot';
/** Marks the element the highlighter renders a component's portal into. */
export const PREVIEW_ATTRIBUTE = 'data-preview';

// The slot's own content is the server HTML or the portal's container, never React's.
const NO_HTML = { __html: '' };
const CONTENTS = { display: 'contents' } as const;

export interface PreviewSlotProps {
  /** The variant whose component this slot shows. */
  variant: string;
  /** The component, rendered here on the server (and without a highlighter above). */
  children?: React.ReactNode;
}

/**
 * Where a variant's component renders. Inline on the server, so the HTML carries it, and
 * without a registry; otherwise an empty box the highlighter moves the component's
 * container into. Slot and container are `display: contents` `<div>`s: no box of their
 * own.
 */
export function PreviewSlot(props: PreviewSlotProps) {
  const { variant, children } = props;
  const portals = React.useContext(PreviewPortalsContext);
  const ref = React.useRef<HTMLDivElement>(null);

  useIsoLayoutEffect(() => {
    const slot = ref.current;
    if (!portals || !slot) {
      return undefined;
    }
    portals.register(variant, slot);
    return () => portals.unregister(variant, slot);
  }, [portals, variant]);

  if (typeof window === 'undefined' || !portals) {
    // The same markup the client ends up with: the slot, then the container.
    return React.createElement(
      'div',
      { [SLOT_ATTRIBUTE]: '', style: CONTENTS },
      React.createElement('div', { [PREVIEW_ATTRIBUTE]: '', style: CONTENTS }, children),
    );
  }
  // Hydrating, this keeps the server's HTML for the component without hydrating it:
  // the component mounts once, in the portal, whose container goes in beside that HTML
  // and replaces it once the component has committed. The empty inner HTML keeps React
  // off the slot's content (the server HTML, then the portal's container).
  return React.createElement('div', {
    [SLOT_ATTRIBUTE]: '',
    ref,
    style: CONTENTS,
    dangerouslySetInnerHTML: NO_HTML,
    suppressHydrationWarning: true,
  });
}

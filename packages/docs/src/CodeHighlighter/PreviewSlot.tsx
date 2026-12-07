'use client';

import * as React from 'react';
import * as ReactDOM from 'react-dom';
import type { Components } from './types';

/**
 * Keeping a demo's preview mounted across the fallback→content swap.
 *
 * `ContentLoading` and `Content` are different components, so the content replaces
 * the loading state, and anything both render mounts again. A variant's component
 * is therefore handed to them as a `PreviewSlot`, and `CodeHighlighterClient`
 * renders the component itself, once, through a portal into a container of its
 * own, which it moves into whichever slot is mounted. React keeps a portal's
 * children while its container stays the same node, so the preview keeps its state
 * through the swap. On the server the slot renders the component inline, and on the
 * client it leaves that HTML in place until the portal's container replaces it.
 */

/** Provided by `CodeHighlighterClient`: where each variant's slot is. */
export interface PreviewPortals {
  register: (variant: string, slot: HTMLElement) => void;
  unregister: (variant: string, slot: HTMLElement) => void;
}

export const PreviewPortalsContext = React.createContext<PreviewPortals | undefined>(undefined);

const useIsoLayoutEffect = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;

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
 * Where a variant's component renders. Inline on the server, so the HTML carries it;
 * on the client, an empty box the highlighter moves the component's container into.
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
    return (
      <div data-preview-slot="" style={CONTENTS}>
        {children}
      </div>
    );
  }
  // Hydrating, this keeps the server's HTML for the component without hydrating
  // it: the component mounts once, in the portal, which then takes its place.
  return (
    <div
      ref={ref}
      data-preview-slot=""
      style={CONTENTS}
      // eslint-disable-next-line react/no-danger -- empty, so React leaves the slot's content (the server HTML, then the portal's container) alone
      dangerouslySetInnerHTML={NO_HTML}
      suppressHydrationWarning
    />
  );
}

/**
 * The host side, for `CodeHighlighterClient`: the portals context for its slots, and
 * the portals that render each variant with a slot mounted, to render somewhere that
 * stays mounted through the swap.
 */
export function usePreviewHost(components: Components | undefined) {
  const slotsRef = React.useRef(new Map<string, HTMLElement[]>());
  const containersRef = React.useRef(new Map<string, HTMLDivElement>());
  const timersRef = React.useRef(new Map<string, ReturnType<typeof setTimeout>>());
  // The variants whose component is mounted: the slot that shows each, and the
  // container its portal renders into.
  const [shown, setShown] = React.useState<
    Record<string, { slot: HTMLElement; container: HTMLDivElement }>
  >({});

  const containerFor = React.useCallback((variant: string) => {
    let container = containersRef.current.get(variant);
    if (!container) {
      container = document.createElement('div');
      container.style.display = 'contents';
      containersRef.current.set(variant, container);
    }
    return container;
  }, []);

  const update = React.useCallback(
    (variant: string) => {
      const slots = slotsRef.current.get(variant) ?? [];
      const slot = slots[slots.length - 1];
      const pending = timersRef.current.get(variant);
      if (slot) {
        if (pending !== undefined) {
          clearTimeout(pending);
          timersRef.current.delete(variant);
        }
        // Into the slot before the component mounts or moves, so it lays out in place.
        const container = containerFor(variant);
        if (container.parentNode !== slot) {
          slot.replaceChildren(container);
        }
        setShown((previous) =>
          previous[variant]?.slot === slot
            ? previous
            : { ...previous, [variant]: { slot, container } },
        );
        return;
      }
      // No slot: unmount the component, unless one mounts in the meantime (a swap
      // that unmounts a slot and mounts the next in separate commits).
      if (pending === undefined) {
        timersRef.current.set(
          variant,
          setTimeout(() => {
            timersRef.current.delete(variant);
            if (!slotsRef.current.get(variant)?.length) {
              setShown((previous) => {
                if (!(variant in previous)) {
                  return previous;
                }
                const next = { ...previous };
                delete next[variant];
                return next;
              });
            }
          }, 0),
        );
      }
    },
    [containerFor],
  );

  const portals = React.useMemo<PreviewPortals>(
    () => ({
      register(variant, slot) {
        slotsRef.current.set(variant, [...(slotsRef.current.get(variant) ?? []), slot]);
        update(variant);
      },
      unregister(variant, slot) {
        slotsRef.current.set(
          variant,
          (slotsRef.current.get(variant) ?? []).filter((other) => other !== slot),
        );
        update(variant);
      },
    }),
    [update],
  );

  React.useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
    };
  }, []);

  const previews = Object.entries(shown).map(([variant, { container }]) => {
    const component = components?.[variant];
    return component == null ? null : ReactDOM.createPortal(component, container, variant);
  });

  return { portals, previews };
}

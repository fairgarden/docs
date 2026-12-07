'use client';

import * as React from 'react';
import * as ReactDOM from 'react-dom';
import type { Components } from './types';
import type { PreviewPortals } from './PreviewPortalsContext';
import { PREVIEW_CONTAINER_TAG } from './PreviewSlot';

const useIsoLayoutEffect = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;

/**
 * A mounted component: the slot that shows it, the container its portal renders into,
 * and whether the slot is hidden (still in the document, but no longer registered).
 */
interface Shown {
  slot: HTMLElement;
  container: HTMLElement;
  hidden?: boolean;
}

/** The slot a variant's component shows in: the first of its slots in the document. */
function firstInDocument(slots: readonly HTMLElement[]): HTMLElement | undefined {
  return [...slots].sort((slot, other) =>
    // eslint-disable-next-line no-bitwise -- compareDocumentPosition returns a bitmask
    slot.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  )[0];
}

/** The variant removed from `shown`, or `shown` itself when it isn't there. */
function without(shown: Record<string, Shown>, variant: string) {
  if (!(variant in shown)) {
    return shown;
  }
  const next = { ...shown };
  delete next[variant];
  return next;
}

/** Everything in the container's slot but the container: the server's HTML for the component. */
function clearAround(container: HTMLElement) {
  const slot = container.parentElement;
  if (!slot) {
    return;
  }
  for (const node of Array.from(slot.childNodes)) {
    if (node !== container) {
      node.remove();
    }
  }
}

/**
 * Rendered after the component, inside its Suspense boundary, so it commits only once
 * the component has: then the server's HTML beside it can go.
 */
function PreviewReady(props: { variant: string; onReady: (variant: string) => void }) {
  const { variant, onReady } = props;
  useIsoLayoutEffect(() => {
    onReady(variant);
  }, [variant, onReady]);
  return null;
}

/**
 * The host side of `PreviewSlot`, for `CodeHighlighterClient`: the context value its
 * slots register with, and a portal for each variant with a slot on the page, to
 * render somewhere that stays mounted through the swap.
 *
 * A variant's container goes into the first of its slots in the document (the others
 * keep whatever they hold), ahead of the server's HTML there, which stays until the
 * component has committed, so it shows while the component loads. With no slot
 * registered the component unmounts, unless its slot is only hidden: a Suspense
 * boundary that suspends again, or an `<Activity mode="hidden">`, unregisters the slot
 * but leaves it in the document, and the component stays mounted there until it shows
 * again or the slot is removed.
 */
export function usePreviewHost(components: Components | undefined) {
  const slotsRef = React.useRef(new Map<string, HTMLElement[]>());
  const containersRef = React.useRef(new Map<string, HTMLElement>());
  const readyRef = React.useRef(new Set<string>());
  const timersRef = React.useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const [shown, setShown] = React.useState<Record<string, Shown>>({});

  const containerFor = React.useCallback((variant: string) => {
    let container = containersRef.current.get(variant);
    if (!container) {
      container = document.createElement(PREVIEW_CONTAINER_TAG);
      container.style.display = 'contents';
      containersRef.current.set(variant, container);
    }
    return container;
  }, []);

  const unmount = React.useCallback((variant: string) => {
    readyRef.current.delete(variant);
    setShown((previous) => without(previous, variant));
  }, []);

  const update = React.useCallback(
    (variant: string) => {
      const slot = firstInDocument(slotsRef.current.get(variant) ?? []);
      const pending = timersRef.current.get(variant);
      if (slot) {
        if (pending !== undefined) {
          clearTimeout(pending);
          timersRef.current.delete(variant);
        }
        // Into the slot before the component mounts or moves, so it lays out in place;
        // never into a slot inside the component itself.
        const container = containerFor(variant);
        if (container.parentNode !== slot && !container.contains(slot)) {
          if (readyRef.current.has(variant)) {
            slot.replaceChildren(container);
          } else {
            slot.prepend(container);
          }
        }
        setShown((previous) =>
          previous[variant]?.slot === slot && !previous[variant].hidden
            ? previous
            : { ...previous, [variant]: { slot, container } },
        );
        return;
      }
      // No slot: once this commit is over, and unless a slot took the component by then,
      // its last slot is hidden or gone (see the effect below).
      if (pending === undefined) {
        timersRef.current.set(
          variant,
          setTimeout(() => {
            timersRef.current.delete(variant);
            if (slotsRef.current.get(variant)?.length) {
              return;
            }
            setShown((previous) => {
              const entry = previous[variant];
              return entry && !entry.hidden
                ? { ...previous, [variant]: { ...entry, hidden: true } }
                : previous;
            });
          }, 0),
        );
      }
    },
    [containerFor],
  );

  const onReady = React.useCallback(
    (variant: string) => {
      readyRef.current.add(variant);
      clearAround(containerFor(variant));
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

  // A component whose slot left the document unmounts; one whose slot is only hidden
  // stays, until the slot leaves the document, which nothing else reports: watched for
  // while any is hidden.
  useIsoLayoutEffect(() => {
    const hidden = Object.entries(shown).filter(([, entry]) => entry.hidden);
    if (hidden.length === 0) {
      return undefined;
    }
    const prune = () => {
      for (const [variant, { slot }] of hidden) {
        if (!slot.isConnected) {
          unmount(variant);
        }
      }
    };
    prune();
    const observer = new MutationObserver(prune);
    observer.observe(document, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [shown, unmount]);

  React.useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const previews = Object.entries(shown).map(([variant, { container }]) => {
    const component = components?.[variant];
    return component == null
      ? null
      : ReactDOM.createPortal(
          <React.Suspense fallback={null}>
            {component}
            <PreviewReady variant={variant} onReady={onReady} />
          </React.Suspense>,
          container,
          variant,
        );
  });

  return { portals, previews };
}

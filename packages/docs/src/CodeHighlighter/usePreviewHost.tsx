'use client';

import * as React from 'react';
import * as ReactDOM from 'react-dom';
import type { Components } from './types';
import { createPreviewRegistry, observeRemoval } from './createPreviewRegistry';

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

/** `shown` with the variant in the slot, or `shown` itself when it is there already. */
function showInSlot(variant: string, slot: HTMLElement, container: HTMLElement) {
  return (shown: Record<string, Shown>) =>
    shown[variant]?.slot === slot && !shown[variant].hidden
      ? shown
      : { ...shown, [variant]: { slot, container } };
}

/** `shown` without the variant, or `shown` itself when it isn't there. */
function removeShown(shown: Record<string, Shown>, variant: string) {
  if (!(variant in shown)) {
    return shown;
  }
  const next = { ...shown };
  delete next[variant];
  return next;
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
 * The host side of `PreviewSlot`, for `CodeHighlighterClient`: the registry its slots
 * register with (see `createPreviewRegistry`), and a portal for each variant with a
 * slot on the page, to render somewhere that stays mounted through the swap.
 *
 * While the server's HTML shows in a component's place its mount is a transition, so a
 * hydrated page of previews mounts without one long task, unless the reader clicks that
 * HTML: then it mounts at once. With nothing to show there, on a page the browser
 * rendered, it mounts with its slot, before the next paint.
 *
 * With no slot registered the component unmounts, unless its slot is only hidden: a
 * Suspense boundary that suspends again, or an `<Activity mode="hidden">`, unregisters
 * the slot but leaves it in the document, and the component stays mounted there until
 * it shows again or the slot is removed.
 */
export function usePreviewHost(components: Components | undefined) {
  const [shown, setShown] = React.useState<Record<string, Shown>>({});
  const [registry] = React.useState(() =>
    createPreviewRegistry({
      show(variant, slot, container, covered) {
        if (covered) {
          React.startTransition(() => setShown(showInSlot(variant, slot, container)));
        } else {
          setShown(showInSlot(variant, slot, container));
        }
      },
      showNow(variant, slot, container) {
        ReactDOM.flushSync(() => setShown(showInSlot(variant, slot, container)));
      },
      hide(variant) {
        setShown((previous) => {
          const entry = previous[variant];
          return entry && !entry.hidden
            ? { ...previous, [variant]: { ...entry, hidden: true } }
            : previous;
        });
      },
    }),
  );

  const unmount = React.useCallback(
    (variant: string) => {
      registry.forget(variant);
      setShown((previous) => removeShown(previous, variant));
    },
    [registry],
  );

  // A component whose hidden slot has left the document unmounts.
  useIsoLayoutEffect(() => {
    const stops = Object.entries(shown)
      .filter(([, entry]) => entry.hidden)
      .map(([variant, { slot }]) => {
        if (!slot.isConnected) {
          unmount(variant);
          return undefined;
        }
        return observeRemoval(slot, () => unmount(variant));
      });
    return () => {
      for (const stop of stops) {
        stop?.();
      }
    };
  }, [shown, unmount]);

  React.useEffect(() => () => registry.dispose(), [registry]);

  const previews = Object.entries(shown).map(([variant, { container }]) => {
    const component = components?.[variant];
    return component == null
      ? null
      : ReactDOM.createPortal(
          <React.Suspense fallback={null}>
            {component}
            <PreviewReady variant={variant} onReady={registry.markReady} />
          </React.Suspense>,
          container,
          variant,
        );
  });

  return { portals: registry, previews };
}

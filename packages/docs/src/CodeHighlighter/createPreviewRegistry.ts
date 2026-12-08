import type { PreviewPortals } from './PreviewPortalsContext';
import { PREVIEW_ATTRIBUTE } from './PreviewSlot';
import { carryAnimations, findCounterpart, readAnimations } from './carryAnimations';
import type { PlayedAnimations } from './carryAnimations';

/** What a registry asks its host (`usePreviewHost`) to do. */
export interface PreviewRegistryEvents {
  /**
   * Render the variant's component into `container`, which is now in `slot`.
   * `covered` while the server's HTML shows in the component's place, so it can take
   * its time to mount.
   */
  show: (variant: string, slot: HTMLElement, container: HTMLElement, covered: boolean) => void;
  /**
   * Render the variant's component into `container` before returning, if it can: the
   * reader has clicked the server's HTML that covers it.
   */
  showNow: (variant: string, slot: HTMLElement, container: HTMLElement) => void;
  /** The variant has had no slot since the last commit: its last one is hidden, or gone. */
  hide: (variant: string) => void;
}

/** The slots' side (`PreviewPortals`), and what the host tells the registry. */
export interface PreviewRegistry extends PreviewPortals {
  /** The variant's component has committed, so the server's HTML beside it can go. */
  markReady: (variant: string) => void;
  /** The variant's component has unmounted, so its next mount isn't ready. */
  forget: (variant: string) => void;
  /** Cancels the pending checks, once the host unmounts. */
  dispose: () => void;
}

/** The first of the slots in the document. */
function findFirstSlot(slots: readonly HTMLElement[]): HTMLElement | undefined {
  return [...slots].sort((slot, other) =>
    // eslint-disable-next-line no-bitwise -- compareDocumentPosition returns a bitmask
    slot.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  )[0];
}

/** Removes everything beside the container in its slot: the server's HTML for the component. */
function clearServerHtml(container: HTMLElement) {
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

/** Moves the focus from the server's copy of a component to the same element of the client's. */
function moveFocus(server: Element, container: Element) {
  const focused = server.ownerDocument.activeElement;
  const counterpart =
    focused && server.contains(focused) ? findCounterpart(focused, server, container) : undefined;
  if (counterpart instanceof HTMLElement || counterpart instanceof SVGElement) {
    counterpart.focus({ preventScroll: true });
  }
}

/**
 * Where each variant's slots are, and the container its component renders into, for
 * `usePreviewHost`. A variant's container goes into the first of its slots in the
 * document, ahead of the server's HTML there, which stays until the component is ready,
 * and goes with a container that moves on before then. A variant left without a slot is
 * reported once the commit is over, so a slot that replaces another in the same commit
 * takes the component over first.
 *
 * Neither the client's copy of the server's HTML nor a component in a new slot plays
 * its CSS animations again (see `carryAnimations`). The server's HTML has no handlers,
 * so a click on it has the component mount at once and lands on the component, and the
 * focus goes from the one to the other.
 */
export function createPreviewRegistry(events: PreviewRegistryEvents): PreviewRegistry {
  const slots = new Map<string, HTMLElement[]>();
  const containers = new Map<string, HTMLElement>();
  const ready = new Set<string>();
  const played = new Map<string, PlayedAnimations>();
  const clickListeners = new Map<string, () => void>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();

  function getContainer(variant: string) {
    let container = containers.get(variant);
    if (!container) {
      container = document.createElement('div');
      container.setAttribute(PREVIEW_ATTRIBUTE, '');
      container.style.display = 'contents';
      containers.set(variant, container);
    }
    return container;
  }

  function stopListening(variant: string) {
    clickListeners.get(variant)?.();
    clickListeners.delete(variant);
  }

  /**
   * While the server's HTML covers a component, a click on it is meant for the
   * component: it mounts now, and gets the click on the element the reader clicked.
   * A component that can't mount yet leaves the click to the server's HTML, as before.
   */
  function listenForClicks(variant: string, slot: HTMLElement, container: HTMLElement) {
    stopListening(variant);
    const onClick = (event: MouseEvent) => {
      const server = container.nextElementSibling;
      const { target } = event;
      if (!server || !(target instanceof Element) || !server.contains(target)) {
        return;
      }
      events.showNow(variant, slot, container);
      const counterpart = ready.has(variant)
        ? findCounterpart(target, server, container)
        : undefined;
      if (counterpart) {
        event.preventDefault();
        event.stopImmediatePropagation();
        counterpart.dispatchEvent(new MouseEvent('click', event));
      }
    };
    slot.addEventListener('click', onClick, true);
    clickListeners.set(variant, () => slot.removeEventListener('click', onClick, true));
  }

  function update(variant: string) {
    const slot = findFirstSlot(slots.get(variant) ?? []);
    const pending = timers.get(variant);
    if (slot) {
      if (pending !== undefined) {
        clearTimeout(pending);
        timers.delete(variant);
      }
      // Into the slot before the component mounts or moves, so it lays out in place;
      // never into a slot inside the component itself.
      const container = getContainer(variant);
      const from = container.parentNode;
      if (from !== slot && !container.contains(slot)) {
        if (ready.has(variant)) {
          slot.replaceChildren(container);
          // Back in the document, its animations would start over.
          const before = played.get(variant);
          if (before) {
            carryAnimations(container, before, (element) => element);
          }
        } else if (from && !slot.hasChildNodes()) {
          // The server's HTML beside it comes along, to show until the component is ready.
          slot.append(...Array.from(from.childNodes));
        } else {
          slot.prepend(container);
        }
      }
      played.delete(variant);
      const covered = !ready.has(variant) && container.nextSibling !== null;
      if (covered) {
        listenForClicks(variant, slot, container);
      } else {
        stopListening(variant);
      }
      events.show(variant, slot, container, covered);
      return;
    }
    if (pending === undefined) {
      timers.set(
        variant,
        setTimeout(() => {
          timers.delete(variant);
          if (!slots.get(variant)?.length) {
            events.hide(variant);
          }
        }, 0),
      );
    }
  }

  return {
    register(variant, slot) {
      slots.set(variant, [...(slots.get(variant) ?? []), slot]);
      update(variant);
    },
    unregister(variant, slot) {
      // While the slot is still in the document: leaving it ends the component's animations.
      const container = containers.get(variant);
      if (ready.has(variant) && container?.parentNode === slot && slot.isConnected) {
        played.set(variant, readAnimations(container));
      }
      slots.set(
        variant,
        (slots.get(variant) ?? []).filter((other) => other !== slot),
      );
      update(variant);
    },
    markReady(variant) {
      ready.add(variant);
      const container = getContainer(variant);
      // The reader has watched the server's copy animate: the client's carries on from it.
      const server = container.nextElementSibling;
      if (server?.hasAttribute(PREVIEW_ATTRIBUTE)) {
        carryAnimations(container, readAnimations(server), (element) =>
          findCounterpart(element, container, server),
        );
        moveFocus(server, container);
      }
      stopListening(variant);
      clearServerHtml(container);
    },
    forget(variant) {
      ready.delete(variant);
      played.delete(variant);
      stopListening(variant);
    },
    dispose() {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
      for (const variant of Array.from(clickListeners.keys())) {
        stopListening(variant);
      }
    },
  };
}

interface RemovalWatch {
  node: Node;
  onRemoved: () => void;
}

const removalWatches = new Set<RemovalWatch>();
let removalObserver: MutationObserver | undefined;

function stopObservingIfIdle() {
  if (removalWatches.size === 0) {
    removalObserver?.disconnect();
    removalObserver = undefined;
  }
}

/**
 * Calls `onRemoved` once `node` has left the document, which nothing else reports for
 * a hidden slot. One observer serves every watch on the page, and only while there is
 * one. Returns a function that stops watching.
 */
export function observeRemoval(node: Node, onRemoved: () => void): () => void {
  const watch: RemovalWatch = { node, onRemoved };
  removalWatches.add(watch);
  if (!removalObserver) {
    removalObserver = new MutationObserver(() => {
      for (const entry of Array.from(removalWatches)) {
        if (!entry.node.isConnected) {
          removalWatches.delete(entry);
          entry.onRemoved();
        }
      }
      stopObservingIfIdle();
    });
    removalObserver.observe(document, { childList: true, subtree: true });
  }
  return () => {
    removalWatches.delete(watch);
    stopObservingIfIdle();
  };
}

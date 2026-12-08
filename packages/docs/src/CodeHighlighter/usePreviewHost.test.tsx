/**
 * @vitest-environment jsdom
 */
import * as React from 'react';
import { describe, it, expect, beforeAll, onTestFinished, vi } from 'vitest';
import { render, act } from '@testing-library/react';
import { usePreviewHost } from './usePreviewHost';
import type { PreviewPortals } from './PreviewPortalsContext';
import type { Components } from './types';

beforeAll(() => {
  // Lets `act` flush effects and updates.
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

/** Renders a host for `components`, and returns the registry its slots would use. */
function renderHost(components: Components) {
  let portals: PreviewPortals | undefined;
  function Host() {
    const host = usePreviewHost(components);
    React.useEffect(() => {
      portals = host.portals;
    }, [host.portals]);
    return host.previews;
  }
  const { unmount } = render(<Host />);
  if (!portals) {
    throw new Error('The host gave no registry');
  }
  return { portals, unmount };
}

/** A slot on the page, as a `PreviewSlot` leaves it, holding the given server HTML. */
function addSlot(html = '') {
  const slot = document.createElement('fg-preview-slot');
  slot.innerHTML = html;
  document.body.append(slot);
  onTestFinished(() => slot.remove());
  return slot;
}

/** Waits out the host's check, after a commit, for a slot that's hidden or gone. */
function afterCommit() {
  return act(
    () =>
      new Promise<void>((done) => {
        setTimeout(done, 10);
      }),
  );
}

const Herbs = <i data-testid="herbs">herbs</i>;

describe('usePreviewHost', () => {
  it('mounts a component only once a slot registers, in that slot', () => {
    const { portals } = renderHost({ Herbs });
    expect(document.querySelector('[data-testid="herbs"]')).toBeNull();

    const slot = addSlot();
    act(() => portals.register('Herbs', slot));
    expect(slot.querySelector('fg-preview > [data-testid="herbs"]')).not.toBeNull();
  });

  it('shows the component in the first slot in the document, whatever the order they register in', () => {
    const { portals } = renderHost({ Herbs });
    const first = addSlot();
    const second = addSlot();
    act(() => portals.register('Herbs', second));
    act(() => portals.register('Herbs', first));
    expect(first.querySelector('[data-testid="herbs"]')).not.toBeNull();
    expect(second.childNodes).toHaveLength(0);
  });

  it('leaves the server HTML in the slot until the component has committed', async () => {
    let resolve: () => void = () => {};
    const loaded = new Promise<void>((done) => {
      resolve = done;
    });
    function Suspending() {
      React.use(loaded);
      return <i data-testid="herbs" />;
    }
    const { portals } = renderHost({ Herbs: <Suspending /> });
    const slot = addSlot('<b data-testid="server">server</b>');
    await act(async () => portals.register('Herbs', slot));
    expect(slot.querySelector('[data-testid="server"]')).not.toBeNull();

    await act(async () => {
      resolve();
      await loaded;
    });
    expect(slot.querySelector('[data-testid="server"]')).toBeNull();
    expect(slot.querySelector('[data-testid="herbs"]')).not.toBeNull();
  });

  it('never moves the component into a slot inside itself', () => {
    const { portals } = renderHost({ Herbs });
    const slot = addSlot();
    act(() => portals.register('Herbs', slot));
    const container = slot.firstElementChild;
    const inner = document.createElement('fg-preview-slot');
    container?.append(inner);
    act(() => portals.unregister('Herbs', slot));
    act(() => portals.register('Herbs', inner));
    expect(slot.firstElementChild).toBe(container);
  });

  it('unmounts the component once its slot has left the document', async () => {
    const { portals } = renderHost({ Herbs });
    const slot = addSlot();
    act(() => portals.register('Herbs', slot));
    act(() => {
      portals.unregister('Herbs', slot);
      slot.remove();
    });
    await afterCommit();
    expect(slot.querySelector('[data-testid="herbs"]')).toBeNull();
  });

  it('keeps the component while its slot is only hidden, until the slot leaves the document', async () => {
    const { portals } = renderHost({ Herbs });
    const slot = addSlot();
    act(() => portals.register('Herbs', slot));
    act(() => portals.unregister('Herbs', slot));
    await afterCommit();
    expect(slot.querySelector('[data-testid="herbs"]')).not.toBeNull();

    await act(async () => {
      slot.remove();
      // MutationObserver callbacks run as microtasks.
      await Promise.resolve();
    });
    expect(slot.querySelector('[data-testid="herbs"]')).toBeNull();
  });

  it('keeps the component through a move between slots in one commit', async () => {
    const { portals } = renderHost({ Herbs });
    const from = addSlot();
    const to = addSlot();
    act(() => portals.register('Herbs', from));
    const component = from.querySelector('[data-testid="herbs"]');
    act(() => {
      portals.unregister('Herbs', from);
      from.remove();
      portals.register('Herbs', to);
    });
    await afterCommit();
    expect(to.querySelector('[data-testid="herbs"]')).toBe(component);
  });

  it('leaves no timer behind when it unmounts', () => {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const { portals, unmount } = renderHost({ Herbs });
    const slot = addSlot();
    act(() => portals.register('Herbs', slot));
    act(() => portals.unregister('Herbs', slot));
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});

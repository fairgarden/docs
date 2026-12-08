/**
 * @vitest-environment jsdom
 *
 * The React side of the preview host: mounting each variant's component through a
 * portal, and keeping or unmounting it as its slots come and go. Where the container
 * goes is `createPreviewRegistry`'s, tested in `createPreviewRegistry.test.ts`.
 */
import * as React from 'react';
import * as ReactDOM from 'react-dom';
import { describe, it, expect, beforeAll, onTestFinished } from 'vitest';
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
  render(<Host />);
  if (!portals) {
    throw new Error('The host gave no registry');
  }
  return { portals };
}

/** A slot on the page, as a `PreviewSlot` leaves it, holding the given server HTML. */
function addSlot(html = '') {
  const slot = document.createElement('div');
  slot.setAttribute('data-preview-slot', '');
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
    expect(slot.querySelector('[data-preview] > [data-testid="herbs"]')).not.toBeNull();
  });

  it('mounts a component at once in a slot with nothing to show in its place', () => {
    const { portals } = renderHost({ Herbs });
    const slot = addSlot();
    let mountedAtOnce = false;
    act(() => {
      // As a slot's layout effect registers it: only urgent updates have rendered after.
      ReactDOM.flushSync(() => portals.register('Herbs', slot));
      mountedAtOnce = slot.querySelector('[data-testid="herbs"]') !== null;
    });
    expect(mountedAtOnce).toBe(true);
  });

  it('lets a component mount in its own time while the server HTML shows in its place', () => {
    const { portals } = renderHost({ Herbs });
    const slot = addSlot('<b data-testid="server">server</b>');
    let mountedAtOnce = false;
    act(() => {
      ReactDOM.flushSync(() => portals.register('Herbs', slot));
      mountedAtOnce = slot.querySelector('[data-testid="herbs"]') !== null;
    });
    expect(mountedAtOnce).toBe(false);
    expect(slot.querySelector('[data-testid="herbs"]')).not.toBeNull();
  });

  it('mounts a component at once for a click on the server HTML, and clicks it there', () => {
    let clicks = 0;
    const { portals } = renderHost({
      Herbs: (
        <button
          type="button"
          data-testid="herbs"
          onClick={() => {
            clicks += 1;
          }}
        >
          herbs
        </button>
      ),
    });
    const slot = addSlot('<div data-preview=""><button data-testid="server">herbs</button></div>');
    let mountedBeforeClick = true;
    act(() => {
      ReactDOM.flushSync(() => portals.register('Herbs', slot));
      mountedBeforeClick = slot.querySelector('[data-testid="herbs"]') !== null;
      slot.querySelector<HTMLElement>('[data-testid="server"]')?.click();
    });
    expect(mountedBeforeClick).toBe(false);
    expect(clicks).toBe(1);
    expect(slot.querySelector('[data-testid="server"]')).toBeNull();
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
});

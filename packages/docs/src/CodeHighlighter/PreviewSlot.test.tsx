/**
 * @vitest-environment jsdom
 *
 * How a `PreviewSlot` behaves around the swap: hydrating the server's HTML, slots that
 * render nothing, nest, repeat or hide. The user-facing cases (the preview staying
 * mounted, switching variant) are in `user.spec.tsx`.
 */
import * as React from 'react';
import * as ReactDOM from 'react-dom';
import * as ReactDOMClient from 'react-dom/client';
import { describe, it, expect, beforeAll } from 'vitest';
import { render, screen, act, waitFor } from '@testing-library/react';
import { CoordinatedFallbackContext } from '../CoordinatedLazy/CoordinatedFallbackContext';
import { useCodeFallback } from './useCodeFallback';
import { toPreviewSlot } from './toPreviewSlots';
import {
  Content,
  SwappingPage,
  createContentPage,
  createLoadingPage,
  makePreview,
} from './PreviewSlot.testUtils';
import type { ContentLoadingProps } from './types';

// The server's HTML for `createLoadingPage` and `createContentPage`, as
// `PreviewSlot.server.test.tsx` shows it. Hydrating fails on a slot that no longer matches.
const LOADING_SERVER_HTML =
  '<div data-testid="loading"><div data-preview-slot="" style="display:contents"><div data-preview="" style="display:contents"><span data-testid="preview" data-id="1">preview</span></div></div></div>';
const CONTENT_SERVER_HTML =
  '<div data-testid="content"><div data-preview-slot="" style="display:contents"><div data-preview="" style="display:contents"><span data-testid="preview" data-id="1">preview</span></div></div></div>';

beforeAll(() => {
  // Lets `act` flush effects and updates.
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

/** Hydrates `html`, the server's for `page`, and returns its slot and any recoverable errors. */
async function hydratePage(html: string, page: React.ReactElement) {
  const container = document.createElement('div');
  container.innerHTML = html;
  document.body.append(container);
  const serverPreview = container.querySelector('[data-testid="preview"]');
  const errors: unknown[] = [];
  let root: ReactDOMClient.Root | undefined;
  await act(async () => {
    root = ReactDOMClient.hydrateRoot(container, page, {
      onRecoverableError: (error) => errors.push(error),
    });
  });
  const slot = container.querySelector<HTMLElement>('[data-preview-slot]');
  if (!slot) {
    throw new Error('No slot in the hydrated page');
  }
  return {
    slot,
    serverPreview,
    errors,
    cleanup() {
      act(() => root?.unmount());
      container.remove();
    },
  };
}

/** Hydrates the server's HTML for the loading page, with `Preview` on the client. */
function hydrateLoadingPage(Preview: React.ComponentType) {
  return hydratePage(LOADING_SERVER_HTML, createLoadingPage(Preview));
}

/** Waits out the highlighter's check, after a commit, for a slot that's hidden or gone. */
function afterCommit() {
  return act(
    () =>
      new Promise<void>((done) => {
        setTimeout(done, 10);
      }),
  );
}

describe('PreviewSlot', () => {
  it('hydrates the server HTML without errors, and mounts the component once in its place', async () => {
    const { Preview, counts } = makePreview();
    const page = await hydrateLoadingPage(Preview);
    try {
      expect(page.errors).toEqual([]);
      // Only the portal's container is left in the slot, holding the client's component.
      expect(page.slot.childNodes).toHaveLength(1);
      const previews = page.slot.querySelectorAll('[data-preview] > [data-testid="preview"]');
      expect(previews).toHaveLength(1);
      expect(counts).toEqual({ mounts: 1, unmounts: 0 });
    } finally {
      page.cleanup();
    }
  });

  it.each([
    ['no fallback', {}],
    ['a fallback it skips', { skipFallback: true }],
  ])('hydrates the component in place in a highlighter with %s', async (_, options) => {
    const { Preview, counts } = makePreview();
    const page = await hydratePage(CONTENT_SERVER_HTML, createContentPage(Preview, options));
    try {
      expect(page.errors).toEqual([]);
      // Nothing to keep mounted across a swap, so the server's element is the component's.
      expect(page.slot.querySelector('[data-testid="preview"]')).toBe(page.serverPreview);
      expect(counts).toEqual({ mounts: 1, unmounts: 0 });
    } finally {
      page.cleanup();
    }
  });

  it('keeps the server HTML in the slot until the component has committed', async () => {
    let resolve: () => void = () => {};
    const loaded = new Promise<void>((done) => {
      resolve = done;
    });
    function Suspending() {
      React.use(loaded);
      return <span data-testid="preview" data-id="client" />;
    }
    const page = await hydrateLoadingPage(Suspending);
    try {
      // The server's component shows while the client's loads.
      expect(page.errors).toEqual([]);
      const before = page.slot.querySelectorAll<HTMLElement>('[data-testid="preview"]');
      expect(before).toHaveLength(1);
      expect(before[0].dataset.id).toBe('1');

      await act(async () => {
        resolve();
        await loaded;
      });
      const after = page.slot.querySelectorAll<HTMLElement>('[data-testid="preview"]');
      expect(after).toHaveLength(1);
      expect(after[0].dataset.id).toBe('client');
      expect(page.slot.childNodes).toHaveLength(1);
    } finally {
      page.cleanup();
    }
  });

  it('keeps the server HTML through a swap that comes before the component has committed', async () => {
    let resolve: () => void = () => {};
    const loaded = new Promise<void>((done) => {
      resolve = done;
    });
    function Suspending() {
      React.use(loaded);
      return <span data-testid="preview" data-id="client" />;
    }
    const page = await hydratePage(LOADING_SERVER_HTML, <SwappingPage Preview={Suspending} />);
    try {
      // The content has replaced the loading state, and shows the server's component.
      const content = await screen.findByTestId('content');
      expect(page.errors).toEqual([]);
      expect(content.contains(page.serverPreview)).toBe(true);

      await act(async () => {
        resolve();
        await loaded;
      });
      const after = content.querySelectorAll<HTMLElement>('[data-testid="preview"]');
      expect(after).toHaveLength(1);
      expect(after[0].dataset.id).toBe('client');
    } finally {
      page.cleanup();
    }
  });

  it('shows the component with the loading state on a page the browser renders', () => {
    const { Preview } = makePreview();
    const container = document.createElement('div');
    document.body.append(container);
    const root = ReactDOMClient.createRoot(container);
    try {
      let shownAtOnce = false;
      act(() => {
        // With no server HTML to show in its place, the component can't come a frame late.
        ReactDOM.flushSync(() => root.render(createLoadingPage(Preview)));
        shownAtOnce =
          container.querySelector('[data-testid="loading"] [data-testid="preview"]') !== null;
      });
      expect(shownAtOnce).toBe(true);
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it('mounts no component that no slot renders', async () => {
    const { Preview, counts } = makePreview();
    function Bare(props: ContentLoadingProps<{}>) {
      useCodeFallback(props);
      return <div data-testid="loading" />;
    }
    render(
      <SwappingPage Preview={Preview} fallback={Bare}>
        <div data-testid="content" />
      </SwappingPage>,
    );
    await screen.findByTestId('content');
    expect(counts.mounts).toBe(0);
  });

  it('gives the component the coordinated fallback while the fallback shows, and not after', async () => {
    const nested: boolean[] = [];
    function Preview() {
      const inFallback = React.useContext(CoordinatedFallbackContext) !== undefined;
      React.useEffect(() => {
        nested.push(inFallback);
      }, [inFallback]);
      return <span data-testid="preview" />;
    }
    // A highlighter nested in the component waits for this one's fallback…
    const view = render(createLoadingPage(Preview));
    await screen.findByTestId('preview');
    expect(screen.getByTestId('loading').contains(screen.getByTestId('preview'))).toBe(true);
    expect(nested).toEqual([true]);
    view.unmount();

    // …and once this one has swapped, swaps on its own.
    nested.length = 0;
    render(<SwappingPage Preview={Preview} />);
    await screen.findByTestId('content');
    expect(nested).toEqual([false]);
  });

  it('renders a slot inside the component inline', async () => {
    function Preview() {
      return (
        <span data-testid="preview">{toPreviewSlot('Inner', <span data-testid="inner" />)}</span>
      );
    }
    render(<SwappingPage Preview={Preview} />);
    await screen.findByTestId('content');
    expect(screen.getByTestId('preview').contains(screen.getByTestId('inner'))).toBe(true);
  });

  it('shows the component in the first of two slots', async () => {
    const { Preview, counts } = makePreview();
    function Twice() {
      const component = toPreviewSlot('Default', <Preview />);
      return (
        <div data-testid="content">
          <div data-testid="first">{component}</div>
          <div data-testid="second">{component}</div>
        </div>
      );
    }
    render(
      <SwappingPage Preview={Preview}>
        <Twice />
      </SwappingPage>,
    );
    await screen.findByTestId('content');
    expect(screen.getByTestId('first').contains(screen.getByTestId('preview'))).toBe(true);
    expect(screen.getByTestId('second').textContent).toBe('');
    expect(counts).toEqual({ mounts: 1, unmounts: 0 });
  });

  it('keeps the component mounted while its slot is hidden, until the slot is removed', async () => {
    const { Preview, counts } = makePreview();
    let setMode: (mode: 'visible' | 'hidden') => void = () => {};
    let setPresent: (present: boolean) => void = () => {};
    function Hiding() {
      const [mode, setModeState] = React.useState<'visible' | 'hidden'>('visible');
      const [present, setPresentState] = React.useState(true);
      React.useEffect(() => {
        setMode = setModeState;
        setPresent = setPresentState;
      }, []);
      return present ? (
        <React.Activity mode={mode}>
          <Content />
        </React.Activity>
      ) : null;
    }
    render(
      <SwappingPage Preview={Preview}>
        <Hiding />
      </SwappingPage>,
    );
    await screen.findByTestId('content');

    act(() => setMode('hidden'));
    await afterCommit();
    expect(counts).toEqual({ mounts: 1, unmounts: 0 });
    expect(screen.getByTestId('preview').dataset.id).toBe('1');

    act(() => setMode('visible'));
    expect(screen.getByTestId('content').contains(screen.getByTestId('preview'))).toBe(true);
    expect(counts).toEqual({ mounts: 1, unmounts: 0 });

    act(() => setMode('hidden'));
    await afterCommit();
    act(() => setPresent(false));
    await waitFor(() => expect(counts.unmounts).toBe(1));
  });
});

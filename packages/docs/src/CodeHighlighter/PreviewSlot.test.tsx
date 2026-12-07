/**
 * @vitest-environment jsdom
 *
 * A variant's component stays mounted across the fallback→content swap: the
 * fallback and the content render it through a `PreviewSlot`, and
 * `CodeHighlighterClient` renders it once, through a portal it moves between them.
 */
import * as React from 'react';
import * as ReactDOMClient from 'react-dom/client';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect, beforeAll } from 'vitest';
import { render, screen, act, waitFor } from '@testing-library/react';
import { CodeHighlighterClient } from './CodeHighlighterClient';
import { CoordinatedFallbackContext } from '../CoordinatedLazy/CoordinatedFallbackContext';
import { useCodeFallback } from './useCodeFallback';
import { toPreviewSlot } from './toPreviewSlots';
import {
  Content,
  Loading,
  createLoadingPage,
  makePreview,
  readyCode,
  twoVariants,
} from './PreviewSlot.testUtils';
import type { ContentLoadingProps } from './types';

// Written by `PreviewSlot.server.test.tsx`.
const serverHtml = readFileSync(join(__dirname, '__snapshots__/PreviewSlot.server.html'), 'utf8');

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

/** Hydrates the server's HTML for the loading page, with `Preview` on the client. */
async function hydrateLoadingPage(Preview: React.ComponentType) {
  const container = document.createElement('div');
  container.innerHTML = serverHtml;
  document.body.append(container);
  const errors: unknown[] = [];
  let root: ReactDOMClient.Root | undefined;
  await act(async () => {
    root = ReactDOMClient.hydrateRoot(container, createLoadingPage(Preview), {
      onRecoverableError: (error) => errors.push(error),
    });
  });
  const slot = container.querySelector<HTMLElement>('[data-preview-slot]');
  if (!slot) {
    throw new Error('No slot in the hydrated page');
  }
  return {
    slot,
    errors,
    cleanup() {
      act(() => root?.unmount());
      container.remove();
    },
  };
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

/** A highlighter that swaps once mounted, with one slot in its fallback and its content. */
function SwappingPage(props: {
  Preview: React.ComponentType;
  fallback?: React.ComponentType<ContentLoadingProps<{}>>;
  children?: React.ReactNode;
}) {
  const { Preview, fallback: Fallback = Loading, children = <Content /> } = props;
  return (
    <CodeHighlighterClient
      variants={['Default']}
      precompute={readyCode}
      enhanceAfter="init"
      components={{ Default: <Preview /> }}
      fallback={<Fallback component={toPreviewSlot('Default', <Preview />)} />}
    >
      {children}
    </CodeHighlighterClient>
  );
}

describe('PreviewSlot', () => {
  it('keeps the component mounted when the content replaces the fallback', async () => {
    const { Preview, counts } = makePreview();
    render(<SwappingPage Preview={Preview} />);
    const content = await screen.findByTestId('content');
    expect(screen.queryByTestId('loading')).toBeNull();
    // The same instance, now inside the content, mounted once.
    const preview = screen.getByTestId('preview');
    expect(content.contains(preview)).toBe(true);
    expect(preview.dataset.id).toBe('1');
    expect(counts).toEqual({ mounts: 1, unmounts: 0 });
  });

  it('hydrates the server HTML without errors, and mounts the component once in its place', async () => {
    const { Preview, counts } = makePreview();
    const page = await hydrateLoadingPage(Preview);
    try {
      expect(page.errors).toEqual([]);
      // Only the portal's container is left in the slot, holding the client's component.
      expect(page.slot.childNodes).toHaveLength(1);
      const previews = page.slot.querySelectorAll(
        '[data-preview-container] > [data-testid="preview"]',
      );
      expect(previews).toHaveLength(1);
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

  it('mounts the next variant, and unmounts the last, when the content changes variant', async () => {
    const herbs = makePreview('herbs');
    const shrubs = makePreview('shrubs');
    let select: (variant: string) => void = () => {};
    function Switching() {
      const [variant, setVariant] = React.useState('Herbs');
      React.useEffect(() => {
        select = setVariant;
      }, []);
      return <Content variant={variant} />;
    }
    render(
      <CodeHighlighterClient
        variants={['Herbs', 'Shrubs']}
        precompute={twoVariants}
        enhanceAfter="init"
        components={{ Herbs: <herbs.Preview />, Shrubs: <shrubs.Preview /> }}
        fallback={<Loading component={toPreviewSlot('Herbs', <herbs.Preview />)} />}
      >
        <Switching />
      </CodeHighlighterClient>,
    );
    await screen.findByTestId('content');
    expect(herbs.counts).toEqual({ mounts: 1, unmounts: 0 });

    act(() => select('Shrubs'));
    await screen.findByTestId('shrubs');
    await waitFor(() => expect(herbs.counts.unmounts).toBe(1));
    expect(shrubs.counts.mounts).toBe(1);
    expect(screen.queryByTestId('herbs')).toBeNull();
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

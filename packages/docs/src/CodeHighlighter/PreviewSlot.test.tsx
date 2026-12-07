/**
 * @vitest-environment jsdom
 *
 * A variant's component stays mounted across the fallback→content swap: the
 * fallback and the content render it through a `PreviewSlot`, and
 * `CodeHighlighterClient` renders it once, through a portal it moves between them.
 */
import * as React from 'react';
import * as ReactDOMServer from 'react-dom/server';
import * as ReactDOMClient from 'react-dom/client';
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, screen, act, waitFor } from '@testing-library/react';
import { CodeHighlighterClient } from './CodeHighlighterClient';
import { CodeHighlighterContext } from './CodeHighlighterContext';
import { useCodeFallback } from './useCodeFallback';
import { toPreviewSlot } from './previewSlots';
import type { Code, ContentLoadingProps } from './types';

const hast = { type: 'root' as const, children: [{ type: 'text' as const, value: 'x' }] };
const readyCode = { Default: { source: { hast } } } as unknown as Code;
const twoVariants = {
  A: { source: { hast } },
  B: { source: { hast } },
} as unknown as Code;

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

/**
 * A preview that counts its mounts and keeps an instance id in state, so a
 * remount shows as a new id.
 */
function makePreview(label = 'preview') {
  const counts = { mounts: 0, unmounts: 0 };
  let nextId = 0;
  function Preview() {
    const [id] = React.useState(() => {
      nextId += 1;
      return nextId;
    });
    React.useEffect(() => {
      counts.mounts += 1;
      return () => {
        counts.unmounts += 1;
      };
    }, []);
    return (
      <div data-testid={label} data-id={id}>
        {label}
      </div>
    );
  }
  return { Preview, counts };
}

/** A ContentLoading that renders its component, as a demo's loading state does. */
function Loading(props: ContentLoadingProps<{}>) {
  useCodeFallback(props);
  return <div data-testid="loading">{props.component}</div>;
}

/** A Content that renders the selected variant's component, as a demo does. */
function Content({ variant = 'Default' }: { variant?: string }) {
  const components = React.useContext(CodeHighlighterContext)?.components;
  return <div data-testid="content">{components?.[variant]}</div>;
}

describe('PreviewSlot', () => {
  it('keeps the component mounted when the content replaces the fallback', async () => {
    const { Preview, counts } = makePreview();
    render(
      <CodeHighlighterClient
        variants={['Default']}
        precompute={readyCode}
        enhanceAfter="init"
        components={{ Default: <Preview /> }}
        fallback={<Loading component={toPreviewSlot('Default', <Preview />)} />}
      >
        <Content />
      </CodeHighlighterClient>,
    );
    const content = await screen.findByTestId('content');
    expect(screen.queryByTestId('loading')).toBeNull();
    // The same instance, now inside the content, mounted once.
    const preview = screen.getByTestId('preview');
    expect(content.contains(preview)).toBe(true);
    expect(preview.dataset.id).toBe('1');
    expect(counts).toEqual({ mounts: 1, unmounts: 0 });
  });

  it('keeps the server HTML until the component mounts in its place, once, without hydration errors', async () => {
    const { Preview, counts } = makePreview();
    const page = (
      <CodeHighlighterClient
        variants={['Default']}
        precompute={readyCode}
        components={{ Default: <Preview /> }}
        fallback={<Loading component={toPreviewSlot('Default', <Preview />)} />}
      >
        <Content />
      </CodeHighlighterClient>
    );
    // The server: no `window`, so the slot renders the component inline.
    vi.stubGlobal('window', undefined);
    let html: string;
    try {
      html = ReactDOMServer.renderToString(page);
    } finally {
      vi.unstubAllGlobals();
    }
    expect(html).toContain('data-testid="preview"');

    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.append(container);
    const errors: unknown[] = [];
    const consoleError = vi.spyOn(console, 'error').mockImplementation((...args) => {
      errors.push(args);
    });
    let root: ReactDOMClient.Root | undefined;
    try {
      await act(async () => {
        root = ReactDOMClient.hydrateRoot(container, page, {
          onRecoverableError: (error) => errors.push(error),
        });
      });
      const previews = container.querySelectorAll('[data-testid="preview"]');
      expect(previews).toHaveLength(1);
      expect(container.querySelector('[data-testid="loading"]')?.contains(previews[0])).toBe(true);
      expect(counts.mounts).toBe(1);
      expect(errors).toEqual([]);
    } finally {
      consoleError.mockRestore();
      act(() => root?.unmount());
      container.remove();
    }
  });

  it('mounts no component that no slot renders', async () => {
    const { Preview, counts } = makePreview();
    function Bare(props: ContentLoadingProps<{}>) {
      useCodeFallback(props);
      return <div data-testid="loading" />;
    }
    function BareContent() {
      return <div data-testid="content" />;
    }
    render(
      <CodeHighlighterClient
        variants={['Default']}
        precompute={readyCode}
        enhanceAfter="init"
        components={{ Default: <Preview /> }}
        fallback={<Bare component={toPreviewSlot('Default', <Preview />)} />}
      >
        <BareContent />
      </CodeHighlighterClient>,
    );
    await screen.findByTestId('content');
    expect(counts.mounts).toBe(0);
  });

  it('mounts the next variant, and unmounts the last, when the content changes variant', async () => {
    const a = makePreview('a');
    const b = makePreview('b');
    let select: (variant: string) => void = () => {};
    function Switching() {
      const [variant, setVariant] = React.useState('A');
      React.useEffect(() => {
        select = setVariant;
      }, []);
      return <Content variant={variant} />;
    }
    render(
      <CodeHighlighterClient
        variants={['A', 'B']}
        precompute={twoVariants}
        enhanceAfter="init"
        components={{ A: <a.Preview />, B: <b.Preview /> }}
        fallback={<Loading component={toPreviewSlot('A', <a.Preview />)} />}
      >
        <Switching />
      </CodeHighlighterClient>,
    );
    await screen.findByTestId('content');
    expect(a.counts).toEqual({ mounts: 1, unmounts: 0 });

    act(() => select('B'));
    await screen.findByTestId('b');
    await waitFor(() => expect(a.counts.unmounts).toBe(1));
    expect(b.counts.mounts).toBe(1);
    expect(screen.queryByTestId('a')).toBeNull();
  });
});

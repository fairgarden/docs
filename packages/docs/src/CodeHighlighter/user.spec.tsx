/**
 * @vitest-environment jsdom
 *
 * Integration tests for the full `CodeHighlighter` (client) render path. These
 * exercise the real component — `CodeHighlighterClient` driving a `useCode`
 * content — and document the user-facing behaviors:
 *
 * - Rendering precomputed, highlighted code
 * - Switching variants
 * - Switching files within a variant
 * - Toggling a transform (e.g. TS → JS)
 * - Editing a controlled file (re-highlight)
 * - Keeping a demo's preview mounted when the content replaces the loading state
 *
 * NOT covered here: the fallback↔content swap of the code and the
 * residual-compression variant swap. Both need a *server-rendered + hydrated*
 * tree to commit the swap — a client-only render (jsdom or vitest-browser) sits
 * on the fallback and never mounts the content, so they belong in an E2E against
 * the built docs. (With `enhanceAfter="init"` and precomputed code, as the
 * preview tests use, a client-only render does swap.) The
 * residual decode *logic* (producer compresses → client decompresses with the
 * rendered dictionary → scatters → variant decodes) is unit-verified in
 * `prepareInitialSource.test.tsx`.
 *
 * These tests use inline HAST sources (already "highlighted"), so they render
 * directly without the fallback hoist. They read as documentation of the
 * component's user cases; keep them readable over clever.
 */
import * as React from 'react';
import * as ReactDOMClient from 'react-dom/client';
import { describe, it, expect, beforeAll } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import { CodeHighlighterClient } from './CodeHighlighterClient';
import { useCode } from '../useCode';
import { CodeControllerContext } from '../CodeControllerContext';
import { CodeContext } from '../CodeProvider/CodeContext';
import { parseControlledCode } from './parseControlledCode';
import { createParseSource } from '../pipeline/parseSource';
import { preloadSourceEditingEngine } from '../useCode/useSourceEditing';
import { preloadTransformEngine } from '../useCode/transformEngineCache';
import { createCompressedFile } from '../pipeline/hastUtils/hastCompression.testUtils';
import {
  Content,
  HeldPage,
  Loading,
  SwappingPage,
  createLoadingPage,
  makePreview,
  twoVariants,
} from './PreviewSlot.testUtils';
import { toPreviewSlot } from './toPreviewSlots';
import type { Code, ContentProps, ControlledCode, HastRoot, ParseSource } from './types';

let parseSource: ParseSource;

// `<Pre>` observes line/frame visibility; jsdom ships neither observer. Stub
// them as no-ops so the rendered code commits (frames stay at their initial
// visibility, which is all these tests assert against). Also warm the editing
// engine and a real Starry Night parser so the controlled-edit re-highlight
// runs synchronously.
beforeAll(async () => {
  class NoopObserver {
    observe() {}

    unobserve() {}

    disconnect() {}

    takeRecords(): IntersectionObserverEntry[] {
      return [];
    }
  }
  globalThis.IntersectionObserver = NoopObserver as unknown as typeof IntersectionObserver;
  globalThis.ResizeObserver = NoopObserver as unknown as typeof ResizeObserver;
  await preloadSourceEditingEngine();
  parseSource = await createParseSource();
});

/** A stateful `CodeControllerContext` host — the controller a live editor wires. */
function CodeController({ children }: { children: React.ReactNode }) {
  const [controlledCode, setControlledCode] = React.useState<ControlledCode | undefined>(undefined);
  const value = React.useMemo(
    () => ({ code: controlledCode, setCode: setControlledCode }),
    [controlledCode],
  );
  return <CodeControllerContext.Provider value={value}>{children}</CodeControllerContext.Provider>;
}

/** A minimal "already highlighted" HAST source: one frame, one line of text. */
function highlighted(text: string): HastRoot {
  return {
    type: 'root',
    data: { totalLines: 1, focusedLines: 1 },
    children: [
      {
        type: 'element',
        tagName: 'span',
        properties: { className: 'frame' },
        children: [
          {
            type: 'element',
            tagName: 'span',
            properties: { className: 'line', dataLn: 1 },
            children: [{ type: 'text', value: text }],
          },
        ],
      },
    ],
  };
}

/**
 * A representative content component: renders the selected file and exposes the
 * variant/file/transform controls a real demo would, so the tests interact the
 * way a user does.
 */
function Demo(props: ContentProps<object>) {
  const code = useCode(props, { variantSwapDelay: 0, transformDelay: 0 });
  return (
    <div>
      <span data-testid="variant">{code.selectedVariant}</span>
      <span data-testid="file">{code.selectedFileName}</span>
      <span data-testid="transform">{String(code.selectedTransform ?? 'none')}</span>
      <pre data-testid="code">{code.selectedFile}</pre>
      {code.variants.map((variant) => (
        <button
          key={variant}
          type="button"
          data-testid={`variant:${variant}`}
          onClick={() => code.selectVariant(variant)}
        >
          {variant}
        </button>
      ))}
      {code.files.map((file) => (
        <button
          key={file.name}
          type="button"
          data-testid={`file:${file.name}`}
          onClick={() => code.selectFileName(file.name)}
        >
          {file.name}
        </button>
      ))}
      {code.availableTransforms.map((transform) => (
        <button
          key={transform}
          type="button"
          data-testid={`transform:${transform}`}
          onClick={() => code.selectTransform(transform)}
        >
          {transform}
        </button>
      ))}
      {code.setSource ? (
        <button
          type="button"
          data-testid="edit"
          onClick={() => code.setSource?.('const edited = 99;')}
        >
          edit
        </button>
      ) : null}
    </div>
  );
}

describe('CodeHighlighter rendering', () => {
  it('renders the selected variant of precomputed, highlighted code', () => {
    const code = {
      JavaScript: { fileName: 'app.js', source: highlighted('const answer = 42;') },
      TypeScript: { fileName: 'app.ts', source: highlighted('const answer: number = 42;') },
    } as unknown as Code;

    render(
      <CodeHighlighterClient
        variants={['JavaScript', 'TypeScript']}
        precompute={code}
        url="file:///app"
      >
        <Demo />
      </CodeHighlighterClient>,
    );

    expect(screen.getByTestId('variant').textContent).toBe('JavaScript');
    expect(screen.getByTestId('code').textContent).toContain('const answer = 42;');
  });

  it('switches the rendered code when the user selects another variant', async () => {
    const code = {
      JavaScript: { fileName: 'app.js', source: highlighted('const answer = 42;') },
      TypeScript: { fileName: 'app.ts', source: highlighted('const answer: number = 42;') },
    } as unknown as Code;

    render(
      <CodeHighlighterClient
        variants={['JavaScript', 'TypeScript']}
        precompute={code}
        url="file:///app"
      >
        <Demo />
      </CodeHighlighterClient>,
    );

    act(() => {
      screen.getByTestId('variant:TypeScript').click();
    });

    // The rendered code follows the committed swap (the label reflects intent
    // sooner); wait for the swap to land.
    await waitFor(() =>
      expect(screen.getByTestId('code').textContent).toContain('const answer: number = 42;'),
    );
  });

  it('switches the rendered file when the user selects another file in the variant', async () => {
    const code = {
      Default: {
        fileName: 'index.js',
        source: highlighted('export { run } from "./run";'),
        extraFiles: { 'run.js': { source: highlighted('export function run() {}') } },
      },
    } as unknown as Code;

    render(
      <CodeHighlighterClient variants={['Default']} precompute={code} url="file:///index.js">
        <Demo />
      </CodeHighlighterClient>,
    );

    expect(screen.getByTestId('file').textContent).toBe('index.js');
    expect(screen.getByTestId('code').textContent).toContain('export { run }');

    act(() => {
      screen.getByTestId('file:run.js').click();
    });

    await waitFor(() => expect(screen.getByTestId('file').textContent).toBe('run.js'));
    expect(screen.getByTestId('code').textContent).toContain('export function run()');
  });

  it('surfaces a declared transform and applies it when toggled', async () => {
    // The variant declares a `js` transform (manifest). Toggling it commits the
    // transform: `selectedTransform` flips and the file is renamed per the
    // manifest. (Applying the delta to the HAST is unit-tested in
    // `TransformEngine.test`; here we document the user-facing toggle + rename.)
    const code = {
      Default: {
        fileName: 'app.ts',
        source: highlighted('const answer: number = 42;'),
        transforms: { js: { fileName: 'app.js', hasDelta: true } },
      },
    } as unknown as Code;

    render(
      <CodeHighlighterClient variants={['Default']} precompute={code} url="file:///app.ts">
        <Demo />
      </CodeHighlighterClient>,
    );

    // The transform is offered to the user, and nothing is applied yet.
    expect(screen.getByTestId('transform:js')).toBeTruthy();
    expect(screen.getByTestId('transform').textContent).toBe('none');
    expect(screen.getByTestId('file').textContent).toBe('app.ts');

    act(() => {
      screen.getByTestId('transform:js').click();
    });

    // The toggle commits: the transform is selected and the file renamed.
    await waitFor(() => expect(screen.getByTestId('transform').textContent).toBe('js'));
    await waitFor(() => expect(screen.getByTestId('file').textContent).toBe('app.js'));
  });

  it('offers only the transforms the selected variant declares', async () => {
    // Only the first variant declares a `js` transform, so the toggle must go
    // away when the user switches to the second one.
    window.localStorage.clear();
    const code = {
      Typed: {
        fileName: 'Button.tsx',
        source: highlighted('const button: number = 1;'),
        transforms: { js: { fileName: 'Button.jsx', hasDelta: true } },
      },
      Plain: { fileName: 'Button.js', source: highlighted('const button = 1;') },
    } as unknown as Code;

    render(
      <CodeHighlighterClient variants={['Typed', 'Plain']} precompute={code} url="file:///Button">
        <Demo />
      </CodeHighlighterClient>,
    );

    expect(screen.getByTestId('transform:js')).toBeTruthy();

    act(() => {
      screen.getByTestId('variant:Plain').click();
    });
    await waitFor(() =>
      expect(screen.getByTestId('code').textContent).toContain('const button = 1;'),
    );
    expect(screen.queryByTestId('transform:js')).toBeNull();

    act(() => {
      screen.getByTestId('variant:Typed').click();
    });
    await waitFor(() =>
      expect(screen.getByTestId('code').textContent).toContain('const button: number = 1;'),
    );
    expect(screen.getByTestId('transform:js')).toBeTruthy();
  });

  it('offers only the transforms of the variant it renders when the highlighter is given a variant', async () => {
    // The highlighter is told `Typed` is the current variant, but the content
    // selects and renders its own (`Plain`, the first). Only `Typed` declares a
    // `js` transform, so no toggle may show until the user switches to it.
    window.localStorage.clear();
    const code = {
      Plain: { fileName: 'Button.js', source: highlighted('const button = 1;') },
      Typed: {
        fileName: 'Button.tsx',
        source: highlighted('const button: number = 1;'),
        transforms: { js: { fileName: 'Button.jsx', hasDelta: true } },
      },
    } as unknown as Code;

    render(
      <CodeHighlighterClient
        variants={['Plain', 'Typed']}
        variant="Typed"
        precompute={code}
        url="file:///Button"
      >
        <Demo />
      </CodeHighlighterClient>,
    );

    expect(screen.getByTestId('variant').textContent).toBe('Plain');
    expect(screen.queryByTestId('transform:js')).toBeNull();

    act(() => {
      screen.getByTestId('variant:Typed').click();
    });
    await waitFor(() =>
      expect(screen.getByTestId('code').textContent).toContain('const button: number = 1;'),
    );
    expect(screen.getByTestId('transform:js')).toBeTruthy();
  });

  it('offers only the transforms of the variant it renders when a controller selects another variant', async () => {
    // A controller that only selects (owns no code) points the highlighter at
    // `Typed`, while the content renders its own first variant, `Plain`.
    window.localStorage.clear();
    const code = {
      Plain: { fileName: 'Button.js', source: highlighted('const button = 1;') },
      Typed: {
        fileName: 'Button.tsx',
        source: highlighted('const button: number = 1;'),
        transforms: { js: { fileName: 'Button.jsx', hasDelta: true } },
      },
    } as unknown as Code;

    render(
      <CodeControllerContext.Provider value={{ selection: { variant: 'Typed' } }}>
        <CodeHighlighterClient variants={['Plain', 'Typed']} precompute={code} url="file:///Button">
          <Demo />
        </CodeHighlighterClient>
      </CodeControllerContext.Provider>,
    );

    expect(screen.getByTestId('variant').textContent).toBe('Plain');
    expect(screen.queryByTestId('transform:js')).toBeNull();

    act(() => {
      screen.getByTestId('variant:Typed').click();
    });
    await waitFor(() =>
      expect(screen.getByTestId('code').textContent).toContain('const button: number = 1;'),
    );
    expect(screen.getByTestId('transform:js')).toBeTruthy();
  });

  it('keeps a transform applied when the user switches to a variant whose file has the same name', async () => {
    // Production payloads compress each file with its own `fallback` text as the
    // DEFLATE dictionary. Both variants name their file `app.ts`, so the second
    // must decode with ITS dictionary, not the first variant's same-named one.
    // Start from no stored transform preference so the toggle is exercised.
    window.localStorage.clear();
    await preloadTransformEngine();
    const compressed = (text: string) => ({
      ...createCompressedFile(text, highlighted(text)),
      totalLines: 1,
    });
    const toJs = (text: string) => ({
      js: {
        fileName: 'app.js',
        delta: {
          children: {
            _t: 'a',
            0: { children: { _t: 'a', 0: { children: { _t: 'a', 0: { value: [text] } } } } },
          },
        },
      },
    });
    const code = {
      Plain: {
        fileName: 'app.ts',
        ...compressed('const answer: number = 42;'),
        transforms: toJs('const answer = 42;'),
      },
      Doubled: {
        fileName: 'app.ts',
        ...compressed('const answer: number = 21 * 2;'),
        transforms: toJs('const answer = 21 * 2;'),
      },
    } as unknown as Code;

    render(
      <CodeHighlighterClient variants={['Plain', 'Doubled']} precompute={code} url="file:///app.ts">
        <Demo />
      </CodeHighlighterClient>,
    );

    expect(screen.getByTestId('transform').textContent).toBe('none');
    act(() => {
      screen.getByTestId('transform:js').click();
    });
    await waitFor(() =>
      expect(screen.getByTestId('code').textContent).toContain('const answer = 42;'),
    );

    act(() => {
      screen.getByTestId('variant:Doubled').click();
    });

    // The incoming variant renders with the transform still applied.
    await waitFor(() => expect(screen.getByTestId('code').textContent).toContain('21 * 2'));
    expect(screen.getByTestId('code').textContent).toContain('const answer = 21 * 2;');
    expect(screen.getByTestId('file').textContent).toBe('app.js');
  });

  it('re-highlights a controlled file after the user edits it', async () => {
    const code = {
      Default: { fileName: 'app.js', source: highlighted('const answer = 42;') },
    } as unknown as Code;

    render(
      <CodeContext.Provider value={{ parseSource, parseControlledCode }}>
        <CodeController>
          <CodeHighlighterClient variants={['Default']} code={code} url="file:///app.js">
            <Demo />
          </CodeHighlighterClient>
        </CodeController>
      </CodeContext.Provider>,
    );

    // Editing is available (a controller with setCode is in scope) and the
    // original code renders.
    expect(screen.getByTestId('edit')).toBeTruthy();
    expect(screen.getByTestId('code').textContent).toContain('const answer = 42;');

    act(() => {
      screen.getByTestId('edit').click();
    });

    // The edit commits to the controller and re-highlights through the real
    // parser, so the rendered code reflects the new source.
    await waitFor(() =>
      expect(screen.getByTestId('code').textContent).toContain('const edited = 99;'),
    );
  });
});

describe('CodeHighlighter demo preview', () => {
  it('keeps the preview mounted, with its state, when the code replaces the loading state', async () => {
    const { Preview, counts } = makePreview();
    render(<SwappingPage Preview={Preview} />);

    const content = await screen.findByTestId('content');
    expect(screen.queryByTestId('loading')).toBeNull();
    // The instance the loading state mounted, now inside the content.
    const preview = screen.getByTestId('preview');
    expect(content.contains(preview)).toBe(true);
    expect(preview.dataset.id).toBe('1');
    expect(counts).toEqual({ mounts: 1, unmounts: 0 });
  });

  it('keeps the preview a visitor already sees when the code replaces the loading state later', async () => {
    const { Preview, counts } = makePreview();
    const view = render(<HeldPage Preview={Preview} swap={false} />);

    // The loading state shows first, with the preview in it.
    const preview = screen.getByTestId('preview');
    expect(screen.getByTestId('loading').contains(preview)).toBe(true);

    // The same element, with the same state, is in the content once it arrives.
    view.rerender(<HeldPage Preview={Preview} swap />);
    const content = await screen.findByTestId('content');
    expect(screen.getByTestId('preview')).toBe(preview);
    expect(content.contains(preview)).toBe(true);
    expect(preview.dataset.id).toBe('1');
    expect(counts).toEqual({ mounts: 1, unmounts: 0 });
  });

  it('answers a click on the preview that comes before the browser has mounted it', async () => {
    function Counter() {
      const [count, setCount] = React.useState(0);
      return (
        <button type="button" data-testid="preview" onClick={() => setCount(count + 1)}>
          {count} clicks
        </button>
      );
    }
    // The server's HTML for the loading state, with the preview's button in it.
    const page = document.createElement('div');
    page.innerHTML =
      '<div data-testid="loading"><div data-preview-slot="" style="display:contents"><div data-preview="" style="display:contents"><button type="button" data-testid="preview">0<!-- --> clicks</button></div></div></div>';
    document.body.append(page);
    let root: ReactDOMClient.Root | undefined;
    try {
      await act(async () => {
        root = ReactDOMClient.hydrateRoot(page, createLoadingPage(Counter));
        // The page has yet to hydrate: this is the server's button.
        screen.getByTestId('preview').click();
      });
      expect(screen.getByTestId('preview').textContent).toBe('1 clicks');
    } finally {
      act(() => root?.unmount());
      page.remove();
    }
  });

  it('shows the preview of the variant the user switches to, and unmounts the last', async () => {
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
});

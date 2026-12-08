/**
 * @vitest-environment jsdom
 *
 * A demo with a `ContentFrame`. The frame renders the preview once, around the loading
 * state and the content, so the preview hydrates with the page and stays as it is when
 * the content replaces the loading state.
 */
import * as React from 'react';
import * as ReactDOMServer from 'react-dom/server';
import * as ReactDOMClient from 'react-dom/client';
import { describe, it, expect, beforeAll } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { CodeHighlighter } from './CodeHighlighter';
import { useCodeFallback } from './useCodeFallback';
import { useContentFrame } from './useContentFrame';
import { CodeControllerContext } from '../CodeControllerContext';
import { useDemo } from '../useDemo';
import type { Code, ContentFrameProps, ContentLoadingProps, ContentProps, HastRoot } from './types';

beforeAll(() => {
  // `<Pre>` observes frame visibility; jsdom has neither observer.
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
  // Lets `act` flush effects and updates.
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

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

const code: Code = {
  Herbs: { fileName: 'Herbs.tsx', source: highlighted('herbs') },
  Shrubs: { fileName: 'Shrubs.tsx', source: highlighted('shrubs') },
};

/**
 * A preview that counts its mounts and unmounts, and keeps a count of clicks in state,
 * so a remount shows as a count back at zero.
 */
function makePreview(label: string) {
  const counts = { mounts: 0, unmounts: 0 };
  function Preview() {
    const [clicks, setClicks] = React.useState(0);
    React.useEffect(() => {
      counts.mounts += 1;
      return () => {
        counts.unmounts += 1;
      };
    }, []);
    return (
      <button type="button" data-testid={label} onClick={() => setClicks(clicks + 1)}>
        {label} {clicks}
      </button>
    );
  }
  return { Preview, counts };
}

/** The frame: the preview on top, with the error of a live preview, and the code below. */
function Frame(props: ContentFrameProps<object>) {
  const { error } = useContentFrame();
  return (
    <section data-testid="frame">
      <div data-testid="preview">
        {error ? <p role="alert">{error}</p> : null}
        {props.component}
      </div>
      {props.children}
    </section>
  );
}

/** A loading state that would render the preview, were it given one. */
function Loading(props: ContentLoadingProps<object>) {
  useCodeFallback(props);
  return <div data-testid="loading">{props.component}</div>;
}

/** A content that would render the preview, were it given one, and switches variants. */
function Content(props: ContentProps<object>) {
  const demo = useDemo(props, { variantSwapDelay: 0 });
  return (
    <div data-testid="content">
      {demo.component}
      {demo.variants.map((variant) => (
        <button key={variant} type="button" onClick={() => demo.selectVariant(variant)}>
          Show {variant}
        </button>
      ))}
    </div>
  );
}

/** A demo of two variants, in a frame. */
function createDemo(herbs: React.ComponentType, shrubs: React.ComponentType = herbs) {
  const Herbs = herbs;
  const Shrubs = shrubs;
  return (
    <CodeHighlighter
      precompute={code}
      components={{ Herbs: <Herbs />, Shrubs: <Shrubs /> }}
      Content={Content}
      ContentLoading={Loading}
      ContentFrame={Frame}
    />
  );
}

describe('CodeHighlighter with a ContentFrame', () => {
  it('renders the preview in the frame on the server, and gives none to the loading state', () => {
    const { Preview } = makePreview('herbs');
    expect(ReactDOMServer.renderToString(createDemo(Preview))).toMatchInlineSnapshot(
      `"<section data-testid="frame"><div data-testid="preview"><button type="button" data-testid="herbs">herbs<!-- --> <!-- -->0</button></div><div data-testid="loading"></div></section>"`,
    );
  });

  it('hydrates the preview in place, and keeps it when the content replaces the loading state', async () => {
    const { Preview, counts } = makePreview('herbs');
    const page = document.createElement('div');
    page.innerHTML = ReactDOMServer.renderToString(createDemo(Preview));
    document.body.append(page);
    const serverPreview = screen.getByTestId('herbs');
    const errors: unknown[] = [];
    let root: ReactDOMClient.Root | undefined;
    try {
      await act(async () => {
        root = ReactDOMClient.hydrateRoot(page, createDemo(Preview), {
          onRecoverableError: (error) => errors.push(error),
        });
      });
      // The server's button is the preview's own, and it answers a click.
      expect(errors).toEqual([]);
      expect(screen.getByTestId('herbs')).toBe(serverPreview);
      act(() => serverPreview.click());
      expect(serverPreview.textContent).toBe('herbs 1');

      // The same button, with its state, once the content has replaced the loading state.
      await screen.findByTestId('content');
      expect(screen.queryByTestId('loading')).toBeNull();
      expect(screen.getAllByTestId('herbs')).toEqual([serverPreview]);
      expect(serverPreview.textContent).toBe('herbs 1');
      expect(counts).toEqual({ mounts: 1, unmounts: 0 });
    } finally {
      act(() => root?.unmount());
      page.remove();
    }
  });

  it('shows the preview with the loading state, then with the content, without mounting it again', async () => {
    const { Preview, counts } = makePreview('herbs');
    render(createDemo(Preview));

    // The loading state shows first: the preview is in the frame, not in the loading state.
    const preview = screen.getByTestId('herbs');
    expect(screen.getByTestId('preview').contains(preview)).toBe(true);
    expect(screen.getByTestId('loading').contains(preview)).toBe(false);
    act(() => preview.click());

    const content = await screen.findByTestId('content');
    expect(screen.getAllByTestId('herbs')).toEqual([preview]);
    expect(content.contains(preview)).toBe(false);
    expect(preview.textContent).toBe('herbs 1');
    expect(counts).toEqual({ mounts: 1, unmounts: 0 });
  });

  it('shows the preview of the variant the user switches to', async () => {
    const herbs = makePreview('herbs');
    const shrubs = makePreview('shrubs');
    render(createDemo(herbs.Preview, shrubs.Preview));
    await screen.findByTestId('content');

    act(() => screen.getByRole('button', { name: 'Show Shrubs' }).click());
    const preview = await screen.findByTestId('shrubs');
    expect(screen.getByTestId('preview').contains(preview)).toBe(true);
    expect(screen.queryByTestId('herbs')).toBeNull();
    expect(herbs.counts).toEqual({ mounts: 1, unmounts: 1 });
    expect(shrubs.counts).toEqual({ mounts: 1, unmounts: 0 });
  });

  it('gives the frame the error of the live preview it shows', async () => {
    const { Preview } = makePreview('herbs');
    render(
      <CodeControllerContext.Provider value={{ errors: { Herbs: 'Herbs wilted' } }}>
        {createDemo(Preview)}
      </CodeControllerContext.Provider>,
    );
    expect(screen.getByRole('alert').textContent).toBe('Herbs wilted');
  });

  it('shows the live preview a controller gives for the variant', async () => {
    const { Preview } = makePreview('herbs');
    render(
      <CodeControllerContext.Provider
        value={{ components: { Herbs: <i data-testid="live">live herbs</i> } }}
      >
        {createDemo(Preview)}
      </CodeControllerContext.Provider>,
    );
    expect(screen.getByTestId('preview').contains(screen.getByTestId('live'))).toBe(true);
    expect(screen.queryByTestId('herbs')).toBeNull();
  });
});

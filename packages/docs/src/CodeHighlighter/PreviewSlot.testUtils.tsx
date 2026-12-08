import * as React from 'react';
import { CodeHighlighterClient } from './CodeHighlighterClient';
import { CodeHighlighterContext } from './CodeHighlighterContext';
import { useCodeFallback } from './useCodeFallback';
import { toPreviewSlot } from './toPreviewSlots';
import type { Code, ContentLoadingProps } from './types';

const hast = { type: 'root' as const, children: [{ type: 'text' as const, value: 'x' }] };

/** One variant, precomputed, so the highlighter is ready to swap. */
export const readyCode = { Default: { source: { hast } } } as unknown as Code;

/** Two precomputed variants. */
export const twoVariants = {
  Herbs: { source: { hast } },
  Shrubs: { source: { hast } },
} as unknown as Code;

/**
 * A preview that counts its mounts and unmounts and keeps an instance id in state,
 * so a remount shows as a new id.
 */
export function makePreview(label = 'preview') {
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
      <span data-testid={label} data-id={id}>
        {label}
      </span>
    );
  }
  return { Preview, counts };
}

/** A ContentLoading that renders its component, as a demo's loading state does. */
export function Loading(props: ContentLoadingProps<{}>) {
  useCodeFallback(props);
  return <div data-testid="loading">{props.component}</div>;
}

/** A Content that renders a variant's component from the context, as `useDemo` gives it. */
export function Content({ variant = 'Default' }: { variant?: string }) {
  const components = React.useContext(CodeHighlighterContext)?.components;
  return <div data-testid="content">{components?.[variant]}</div>;
}

/** A highlighter that swaps once mounted, with one slot in its fallback and its content. */
export function SwappingPage(props: {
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

/**
 * A highlighter that holds its loading state until `swap`, and then swaps as soon as the
 * browser is idle: for a preview that has mounted, and been seen, before the swap.
 */
export function HeldPage(props: { Preview: React.ComponentType; swap: boolean }) {
  const { Preview, swap } = props;
  return (
    <CodeHighlighterClient
      variants={['Default']}
      precompute={readyCode}
      enhanceAfter={swap ? 'idle' : undefined}
      components={{ Default: <Preview /> }}
      fallback={<Loading component={toPreviewSlot('Default', <Preview />)} />}
    >
      <Content />
    </CodeHighlighterClient>
  );
}

/**
 * A highlighter that never swaps: no fallback, or one it skips. Its content renders on
 * the server, and the preview with it.
 */
export function createContentPage(
  Preview: React.ComponentType,
  options: { skipFallback?: boolean } = {},
) {
  return (
    <CodeHighlighterClient
      variants={['Default']}
      precompute={readyCode}
      components={{ Default: <Preview /> }}
      fallback={
        options.skipFallback ? (
          <Loading component={toPreviewSlot('Default', <Preview />)} />
        ) : undefined
      }
      skipFallback={options.skipFallback}
    >
      <Content />
    </CodeHighlighterClient>
  );
}

/**
 * The page the server-render and hydration tests share: a highlighter still showing its
 * loading state (it swaps only when the browser is idle), with the given preview.
 */
export function createLoadingPage(Preview: React.ComponentType) {
  return (
    <CodeHighlighterClient
      variants={['Default']}
      precompute={readyCode}
      components={{ Default: <Preview /> }}
      fallback={<Loading component={toPreviewSlot('Default', <Preview />)} />}
    >
      <Content />
    </CodeHighlighterClient>
  );
}

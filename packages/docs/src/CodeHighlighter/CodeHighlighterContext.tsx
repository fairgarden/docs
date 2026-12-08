'use client';
import * as React from 'react';
import type { Code, ControlledCode, Fallbacks, HastRoot } from './types';
import type { Selection } from '../CodeControllerContext';
import type { ContentFrameReport } from './contentFrameState';

/**
 * One cached pre-parsed file. Stored per-fileName: each new write replaces
 * any previous entry for that file. The `source` string is the cache key —
 * `parseControlledCode` only reuses `hast` when the controlled-code source
 * is byte-identical, which guarantees the cached HAST matches the input
 * that produced it.
 */
export interface PreParsedCacheEntry {
  source: string;
  hast: HastRoot;
}

export interface CodeHighlighterContextType {
  code?: Code;
  setCode?: React.Dispatch<React.SetStateAction<ControlledCode | undefined>>;
  selection?: Selection;
  setSelection?: React.Dispatch<React.SetStateAction<Selection>>;
  /**
   * Set when a `ContentFrame` renders this highlighter's preview: the content reports
   * to it the variants it has, the one it shows and how to select another (`useCode`
   * does), and `null` once it unmounts.
   */
  reportToFrame?: (content: ContentFrameReport | null) => void;
  /** The frame's focus target, for `useDemo().resetFocus`. */
  frameFocusRef?: React.RefObject<HTMLButtonElement | null>;
  /**
   * Current runtime error message per variant key (or `null` when the variant
   * rendered cleanly), bridged from the controller context. Surfaced through
   * `useDemo().error`.
   */
  errors?: Record<string, string | null>;
  /**
   * Transforms with a real delta for the variant named by
   * `availableTransformsVariant`, i.e. the variant the highlighter considers
   * current. Empty when a `CodeControllerContext` owns the code.
   */
  availableTransforms?: string[];
  /**
   * The variant `availableTransforms` was computed for. That is not always
   * `selection.variant` (a `variant` prop wins over it) nor the variant a
   * consumer that selects variants on its own (like `useCode`) renders, so
   * such a consumer reuses the list only when this names its rendered variant.
   */
  availableTransformsVariant?: string;
  url?: string;
  /**
   * Commit gate for swaps: `true` while the highlighter is still parsing, or
   * computing the transform deltas of a block where any variant has transforms.
   * Variant and transform swaps (and a deferred `expand()`) wait for it, so they
   * never paint a tree that re-flows once the pending work lands.
   */
  deferHighlight?: boolean;
  /**
   * Render-side counterpart of `deferHighlight`: `true` only while the parse is
   * in flight. The code published during the transform-deltas window is already
   * highlighted wherever it can be (see `getPendingTransformedCode`), so
   * rendering doesn't wait for the deltas. Consumers fall back to
   * `deferHighlight` when it's absent.
   */
  deferHighlightRender?: boolean;
  /**
   * Compact fallback data for every variant, keyed by variant and then
   * fileName. Used to render the fallback and as the text dictionary for
   * decompressing a `hastCompressed` payload. That payload only decodes with
   * its own file's dictionary, and variants often share file names, so a
   * consumer that selects variants on its own (like `useCode`) reads the entry
   * for the variant it renders.
   */
  variantFallbacks?: Record<string, Fallbacks>;
  /**
   * Render-side readiness gate. `true` once the highlight trigger
   * (`init` / `hydration` / `idle` / `visible`) has fired *and* the
   * sync `parseCode` pass has resolved, so consumers like `<Pre>`
   * can render the published `code` as highlighted HAST. While
   * `false` they should render the un-highlighted fallback (plain
   * text) — the published `code` may still contain precomputed HAST
   * left over from SSR, so without this gate non-`init` demos would
   * render highlighted spans on the first paint and defeat the
   * deferred-highlighting trigger.
   *
   * Distinct from `deferHighlight`, which is the narrower
   * "highlight pass is actively in flight" signal consumed by
   * barrier gates (e.g. `useTransformManagement.awaitHighlight`)
   * that must not block when no work is queued.
   */
  highlightReady?: boolean;
  /**
   * Echo of the `highlightAfter` prop on the surrounding
   * `CodeHighlighter` / `CodeHighlighterClient`. Consumers such as
   * `useCode` use this to skip transient highlighting-suppression
   * gates that only matter when highlighting is asynchronous — in
   * `'init'` mode the precomputed HAST already carries the highlight
   * spans, so those gates would just cause a visible flash of
   * unhighlighted content during variant swaps.
   */
  highlightAfter?: 'init' | 'hydration' | 'idle';
  /**
   * Echo of the `editActivation` prop on the surrounding `CodeHighlighter` /
   * `CodeHighlighterClient`. `useCode` reads it from here and threads it down to
   * `useEditable` (which defers the `contentEditable` attach when
   * `'interaction'`), so the editing-activation strategy can be configured at
   * the `CodeHighlighter` / demo level rather than inside the content subtree.
   */
  editActivation?: 'eager' | 'interaction';
  /**
   * Callback `useCode` threads down to `useEditable`'s `onActivate`, fired once
   * when the block first engages for editing. `CodeHighlighterClient` supplies it
   * to flip its per-block `activated` state (warming the live-editing engine,
   * grammars, and worker) and to notify the `CodeControllerContext`.
   */
  onEditingActivated?: () => void;
  /**
   * Re-runs the full variant loader on the client and swaps in fresh data,
   * keeping the current highlighted output visible until the new tree lands
   * (stale-while-revalidate). Invalidates the pre-parsed HAST cache. A no-op for
   * a block with no `url` to re-fetch from. Surfaced through `useCode`/`useDemo`.
   */
  refresh?: () => void;
  /**
   * Per-file pre-parsed HAST cache. Populated by `useSourceEditing` when the
   * editable supplies a worker-parsed result alongside a source change, and
   * read by `parseControlledCode` to skip the (sync, main-thread) parse on
   * exact source matches. Owned by `CodeHighlighterClient` via `useRef` so
   * the same `Map` instance is shared across render cycles without being a
   * React dep.
   */
  preParsedCache?: Map<string, PreParsedCacheEntry>;
}

export const CodeHighlighterContext = React.createContext<CodeHighlighterContextType | undefined>(
  undefined,
);

export function useCodeHighlighterContext() {
  const context = React.useContext(CodeHighlighterContext);
  if (context === undefined) {
    throw new Error(
      'CodeHighlighterContext is missing. `useCodeHighlighterContext` must be used within a `CodeHighlighter` component.',
    );
  }
  return context;
}

export function useCodeHighlighterContextOptional() {
  return React.useContext(CodeHighlighterContext);
}

import * as React from 'react';
import type { Components } from './types';

/**
 * Inject a build-time `fallback` into a bridged live-preview node. The controller's
 * components are erased to `ReactNode` across the context, so the type argument on
 * `isValidElement` re-narrows the node to one that accepts `fallback` — no cast. A
 * non-element node (nothing to clone) is returned untouched.
 */
function injectFallback(node: React.ReactNode, fallback: React.ReactNode): React.ReactNode {
  if (!React.isValidElement<{ fallback?: React.ReactNode }>(node)) {
    return node;
  }
  return React.cloneElement(node, { fallback });
}

/**
 * The components to render, given the build-time ones and the live previews a
 * controller has produced.
 *
 * Keep the build-time render for any variant the controller hasn't produced a live
 * preview for yet — an in-flight build, a build error, or a variant with no live build
 * at all — by merging PER VARIANT (live entries override the build-time ones; the rest
 * stay visible). A whole-object swap (`live || components`) would drop the build-time
 * render for ALL variants the instant ANY one went live, flashing empty previews; the
 * merge keeps "no live entry ⇒ show the build-time render".
 *
 * Each live entry is the lazy `DemoRunner`. Render it under a `Suspense` whose fallback is
 * that variant's build-time render (shown while the chunk resolves), AND inject the same
 * build-time render as the runner's `fallback` prop — so a live preview that throws on its
 * FIRST render, before any successful one (e.g. a render-error first edit, where the
 * baseline never got to paint), shows the original instead of blanking.
 */
export function bridgeLiveComponents(
  components: Components | undefined,
  live: Components | undefined,
): Components | undefined {
  if (!live) {
    return components;
  }
  const merged: Components = { ...(components || {}) };
  for (const variant of Object.keys(live)) {
    const buildTime = components?.[variant];
    const liveNode = injectFallback(live[variant], buildTime);
    merged[variant] = React.createElement(
      React.Suspense,
      { key: variant, fallback: buildTime ?? null },
      liveNode,
    );
  }
  return merged;
}

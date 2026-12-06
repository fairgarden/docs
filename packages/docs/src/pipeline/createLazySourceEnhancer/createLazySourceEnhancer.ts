import type { HastRoot, SourceComments, SourceEnhancer } from '../../CodeHighlighter/types';
import { callEnhancer, getEnhancerName } from '../loadIsomorphicCodeVariant/runSourceEnhancers';

// Must stay light: besides types, it imports only the small enhancer helpers, so
// building a lazy enhancer never pulls in the enhancer it defers.

/**
 * Loads the enhancer a lazy enhancer defers: the enhancer itself, or a module whose
 * default export is the enhancer.
 */
export type LoadSourceEnhancer = () => Promise<SourceEnhancer | { default: SourceEnhancer }>;

/**
 * A source enhancer built by `createLazySourceEnhancer`. It isn't `sync`, since
 * whether it returns a promise depends on whether it has loaded yet.
 */
export interface LazySourceEnhancer {
  /**
   * The name of the enhancer it loads, carried from the start, so a tree that
   * enhancer already ran on skips it without loading anything.
   */
  name: string;
  /**
   * Runs the loaded enhancer: synchronously once it has loaded, and through a promise
   * that loads it first before that.
   */
  enhance: (
    root: HastRoot,
    comments: SourceComments | undefined,
    fileName: string,
  ) => HastRoot | Promise<HastRoot>;
  /**
   * Loads the enhancer now, so later calls run synchronously, for instance when a
   * block becomes editable. Optional: the first call loads it anyway.
   */
  preload: () => Promise<void>;
  /** Forgets the loaded enhancer, so the next call loads it again. Intended for tests. */
  reset: () => void;
}

/**
 * Builds a source enhancer that loads its implementation on demand, keeping it out
 * of the initial bundle until a block actually enhances.
 *
 * `load` runs once, on the first call (or `preload()`), and its result is cached for
 * the lifetime of the enhancer. Build the enhancer at module level so every block
 * shares that cache. Until it has loaded, a call returns a promise. After, it runs
 * the loaded enhancer synchronously, so re-enhancing (e.g. while editing) doesn't
 * flash. A failed load is retried on the next call.
 *
 * `name` must be the `name` of the enhancer `load` resolves to. The lazy enhancer
 * carries it from the start, so a tree the enhancer already ran on (at build time or
 * on the server) skips it without loading anything and is never enhanced twice, and
 * a tree it runs on records it in `appliedEnhancers`.
 *
 * Because it can return a promise, it isn't `sync`: `useCode` never runs it while
 * server rendering or hydrating, only right after, so whether the server or the
 * browser has loaded it can't make the hydrated markup differ from the server HTML.
 *
 * @example
 * ```ts
 * const annotateLazy = createLazySourceEnhancer(
 *   'annotate',
 *   async () => (await import('./annotate')).annotate,
 * );
 * ```
 */
export function createLazySourceEnhancer(
  name: string,
  load: LoadSourceEnhancer,
): LazySourceEnhancer {
  if (typeof name !== 'string' || name === '') {
    throw new Error(
      'createLazySourceEnhancer needs a name: the name of the enhancer it loads, so trees that enhancer already ran on skip it.',
    );
  }

  let loaded: SourceEnhancer | undefined;
  let loading: Promise<SourceEnhancer> | undefined;
  // Bumped by `reset()`, so a load that started before it can't repopulate the cache.
  let generation = 0;

  function loadOnce(): Promise<SourceEnhancer> {
    if (loaded) {
      return Promise.resolve(loaded);
    }
    if (!loading) {
      const loadGeneration = generation;
      loading = (async () => {
        try {
          const result = await load();
          // The enhancer itself (a function, or an object with `enhance`), or a module
          // whose default export is the enhancer.
          const enhancer =
            typeof result === 'function' || 'enhance' in result ? result : result.default;
          const loadedName = getEnhancerName(enhancer);
          if (process.env.NODE_ENV !== 'production' && loadedName && loadedName !== name) {
            console.warn(
              `createLazySourceEnhancer: "${name}" loaded an enhancer named "${loadedName}". Use the loaded enhancer's name, so trees it already ran on skip the lazy one.`,
            );
          }
          if (loadGeneration === generation) {
            loaded = enhancer;
          }
          return enhancer;
        } finally {
          // `load()` can throw before it returns a promise, which runs this block
          // before this promise is assigned to `loading`. Wait for that assignment,
          // so a failed load is never left cached.
          await Promise.resolve();
          if (loadGeneration === generation) {
            loading = undefined;
          }
        }
      })();
    }
    return loading;
  }

  async function enhanceOnceLoaded(
    root: HastRoot,
    comments: SourceComments | undefined,
    fileName: string,
  ): Promise<HastRoot> {
    const enhancer = await loadOnce();
    return callEnhancer(enhancer, root, comments, fileName);
  }

  function enhanceLazily(
    root: HastRoot,
    comments: SourceComments | undefined,
    fileName: string,
  ): HastRoot | Promise<HastRoot> {
    if (loaded) {
      return callEnhancer(loaded, root, comments, fileName);
    }
    return enhanceOnceLoaded(root, comments, fileName);
  }

  async function preload(): Promise<void> {
    await loadOnce();
  }

  function reset(): void {
    generation += 1;
    loaded = undefined;
    loading = undefined;
  }

  return { name, enhance: enhanceLazily, preload, reset };
}

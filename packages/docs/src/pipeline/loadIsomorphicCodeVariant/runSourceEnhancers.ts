import type { Root as HastRoot } from 'hast';
import type {
  SourceComments,
  SourceEnhancer,
  SourceEnhancers,
  SyncSourceEnhancerObject,
} from '../../CodeHighlighter/types';

interface AppliedEnhancersData {
  appliedEnhancers?: string[];
}

function getAppliedEnhancers(root: HastRoot): string[] {
  const data = root.data as AppliedEnhancersData | undefined;
  return data?.appliedEnhancers ?? [];
}

/**
 * Whether an enhancer's result is a promise to wait for. Checks for a `then` method
 * rather than `instanceof Promise`, so a promise from another realm or a promise
 * library counts too, callable thenables included.
 */
export function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return (
    ((typeof value === 'object' && value !== null) || typeof value === 'function') &&
    typeof (value as { then?: unknown }).then === 'function'
  );
}

/**
 * The name an enhancer records on the trees it enhances: an object's `name`, or a
 * plain function's deprecated `enhancerName`. `undefined` for an unnamed enhancer.
 */
export function getEnhancerName(enhancer: SourceEnhancer): string | undefined {
  if (typeof enhancer === 'function') {
    return enhancer.enhancerName;
  }
  return enhancer.name;
}

/**
 * Whether `useCode` may run the enhancer while server rendering and hydrating: only
 * an enhancer written as an object with `sync: true`. A plain function never is.
 */
export function isSyncEnhancer(enhancer: SourceEnhancer): enhancer is SyncSourceEnhancerObject {
  return typeof enhancer !== 'function' && enhancer.sync === true;
}

/**
 * Calls an enhancer, written as a plain function or as an object, on `root`. It
 * neither skips the enhancer when the root recorded its name nor records it: see
 * {@link applyEnhancer} for that.
 */
export function callEnhancer(
  enhancer: SourceEnhancer,
  root: HastRoot,
  comments: SourceComments | undefined,
  fileName: string,
): HastRoot | Promise<HastRoot> {
  if (typeof enhancer === 'function') {
    return enhancer(root, comments, fileName);
  }
  return enhancer.enhance(root, comments, fileName);
}

/**
 * Records on the HAST root that an enhancer with this name has been applied,
 * so subsequent passes can skip it. No-op when the enhancer has no name.
 */
export function recordEnhancerApplied(root: HastRoot, enhancer: SourceEnhancer): void {
  const name = getEnhancerName(enhancer);
  if (!name) {
    return;
  }
  const data = (root.data ?? {}) as AppliedEnhancersData;
  const existing = data.appliedEnhancers;
  if (existing && existing.includes(name)) {
    return;
  }
  root.data = {
    ...data,
    appliedEnhancers: existing ? [...existing, name] : [name],
  } as HastRoot['data'];
}

/**
 * Returns true if the enhancer has a stable name that already appears in
 * `root.data.appliedEnhancers`. Unnamed enhancers are never skipped.
 */
export function shouldSkipEnhancer(root: HastRoot, enhancer: SourceEnhancer): boolean {
  const name = getEnhancerName(enhancer);
  if (!name) {
    return false;
  }
  return getAppliedEnhancers(root).includes(name);
}

/**
 * Runs a single enhancer with the skip/record bookkeeping. Returns the
 * (possibly unchanged) root; awaits the enhancer when it returns a promise.
 */
export async function applyEnhancer(
  root: HastRoot,
  comments: SourceComments | undefined,
  fileName: string,
  enhancer: SourceEnhancer,
): Promise<HastRoot> {
  if (shouldSkipEnhancer(root, enhancer)) {
    return root;
  }
  const result = await callEnhancer(enhancer, root, comments, fileName);
  recordEnhancerApplied(result, enhancer);
  return result;
}

/**
 * Runs the enhancer pipeline sequentially, skipping any enhancer whose name is
 * already recorded on the HAST root.
 */
export async function applyEnhancers(
  root: HastRoot,
  comments: SourceComments | undefined,
  fileName: string,
  enhancers: SourceEnhancers,
): Promise<HastRoot> {
  let current = root;
  for (const enhancer of enhancers) {
    // eslint-disable-next-line no-await-in-loop
    current = await applyEnhancer(current, comments, fileName, enhancer);
  }
  return current;
}

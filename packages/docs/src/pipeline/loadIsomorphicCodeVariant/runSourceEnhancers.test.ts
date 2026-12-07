import { describe, it, expect, vi } from 'vitest';
import {
  applyEnhancer,
  applyEnhancers,
  callEnhancer,
  getEnhancerName,
  isPromiseLike,
  isSyncEnhancer,
  recordEnhancerApplied,
  shouldSkipEnhancer,
} from './runSourceEnhancers';
import type {
  HastRoot,
  SourceEnhancer,
  SourceEnhancerFunction,
  SourceEnhancerObject,
} from '../../CodeHighlighter/types';

function makeRoot(appliedEnhancers?: string[]): HastRoot {
  return {
    type: 'root',
    children: [{ type: 'text', value: 'const a = 1;' }],
    ...(appliedEnhancers ? { data: { appliedEnhancers } } : {}),
  };
}

/** Appends `label` to the root's text, so the order enhancers ran in is visible. */
function append(label: string) {
  return (root: HastRoot): HastRoot => ({
    ...root,
    children: [...root.children, { type: 'text', value: label }],
  });
}

function getText(root: HastRoot): string {
  return root.children.map((child) => (child.type === 'text' ? child.value : '')).join('');
}

describe('runSourceEnhancers', () => {
  describe('callEnhancer', () => {
    it('calls a plain function', () => {
      expect(getText(callEnhancer(append('!'), makeRoot(), undefined, 'a.ts') as HastRoot)).toBe(
        'const a = 1;!',
      );
    });

    it('calls the enhance function of an object', () => {
      const enhance = vi.fn(append('!'));
      const root = makeRoot();

      callEnhancer({ enhance }, root, { 1: ['@highlight'] }, 'a.ts');

      expect(enhance).toHaveBeenCalledWith(root, { 1: ['@highlight'] }, 'a.ts');
    });

    it('neither skips nor records a named enhancer', () => {
      const enhance = vi.fn(append('!'));
      const enhancer = { name: 'annotate', enhance };

      callEnhancer(enhancer, makeRoot(['annotate']), undefined, 'a.ts');
      const result = callEnhancer(enhancer, makeRoot(), undefined, 'a.ts') as HastRoot;

      expect(enhance).toHaveBeenCalledTimes(2);
      expect(result.data?.appliedEnhancers).toBeUndefined();
    });
  });

  describe('getEnhancerName', () => {
    it("reads an object's name", () => {
      expect(getEnhancerName({ name: 'annotate', enhance: append('!') })).toBe('annotate');
    });

    it("reads a plain function's deprecated enhancerName", () => {
      const enhancer: SourceEnhancerFunction = append('!');
      enhancer.enhancerName = 'annotate';

      expect(getEnhancerName(enhancer)).toBe('annotate');
    });

    it('is undefined for an unnamed enhancer', () => {
      expect(getEnhancerName(append('!'))).toBeUndefined();
      expect(getEnhancerName({ enhance: append('!') })).toBeUndefined();
    });
  });

  describe('isSyncEnhancer', () => {
    it('is true for an object marked sync', () => {
      expect(isSyncEnhancer({ sync: true, enhance: append('!') })).toBe(true);
    });

    it('is false for an object without sync', () => {
      expect(isSyncEnhancer({ enhance: append('!') })).toBe(false);
      expect(isSyncEnhancer({ sync: false, enhance: append('!') })).toBe(false);
    });

    it('is false for a plain function, even one with the removed enhancerSync flag', () => {
      const enhancer = Object.assign(append('!'), { enhancerSync: true });

      expect(isSyncEnhancer(enhancer as SourceEnhancer)).toBe(false);
    });
  });

  describe('isPromiseLike', () => {
    it('is true for a native promise and for any thenable, callable ones included', () => {
      expect(isPromiseLike(Promise.resolve(makeRoot()))).toBe(true);
      expect(isPromiseLike({ then: () => {} })).toBe(true);
      expect(isPromiseLike(Object.assign(() => {}, { then: () => {} }))).toBe(true);
    });

    it('is false for a root and for values without a then method', () => {
      expect(isPromiseLike(makeRoot())).toBe(false);
      expect(isPromiseLike(null)).toBe(false);
      expect(isPromiseLike({ then: 'not a function' })).toBe(false);
      expect(isPromiseLike(() => {})).toBe(false);
    });
  });

  describe('an enhancer written as an object', () => {
    it('runs its enhance function', async () => {
      const enhance = vi.fn(append('!'));
      const enhancer: SourceEnhancerObject = { enhance };
      const root = makeRoot();

      const result = await applyEnhancer(root, { 1: ['@highlight'] }, 'a.ts', enhancer);

      expect(enhance).toHaveBeenCalledWith(root, { 1: ['@highlight'] }, 'a.ts');
      expect(getText(result)).toBe('const a = 1;!');
    });

    it('records its name on the root', async () => {
      const result: HastRoot = await applyEnhancer(makeRoot(), undefined, 'a.ts', {
        name: 'annotate',
        enhance: append('!'),
      });

      expect(result.data?.appliedEnhancers).toEqual(['annotate']);
    });

    it('is skipped when the root recorded its name', async () => {
      const enhance = vi.fn(append('!'));

      const result = await applyEnhancer(makeRoot(['annotate']), undefined, 'a.ts', {
        name: 'annotate',
        enhance,
      });

      expect(enhance).not.toHaveBeenCalled();
      expect(getText(result)).toBe('const a = 1;');
    });

    it('awaits an enhance function that returns a promise', async () => {
      const result = await applyEnhancer(makeRoot(), undefined, 'a.ts', {
        enhance: async (root) => append('!')(root),
      });

      expect(getText(result)).toBe('const a = 1;!');
    });

    it('always runs when it has no name', () => {
      expect(shouldSkipEnhancer(makeRoot(['annotate']), { enhance: append('!') })).toBe(false);
    });
  });

  describe('an enhancer written as a plain function', () => {
    it('runs it', async () => {
      const result = await applyEnhancer(makeRoot(), undefined, 'a.ts', append('!'));

      expect(getText(result)).toBe('const a = 1;!');
    });

    it('records and skips its deprecated enhancerName', async () => {
      const enhancer: SourceEnhancerFunction = vi.fn(append('!'));
      enhancer.enhancerName = 'annotate';

      const enhanced: HastRoot = await applyEnhancer(makeRoot(), undefined, 'a.ts', enhancer);
      const again = await applyEnhancer(enhanced, undefined, 'a.ts', enhancer);

      expect(enhanced.data?.appliedEnhancers).toEqual(['annotate']);
      expect(getText(again)).toBe('const a = 1;!');
      expect(enhancer).toHaveBeenCalledTimes(1);
    });

    it('always runs when it has no name', () => {
      expect(shouldSkipEnhancer(makeRoot(['annotate']), append('!'))).toBe(false);
    });
  });

  it('runs functions and objects in order, each on the output of the one before', async () => {
    const result = await applyEnhancers(makeRoot(), undefined, 'a.ts', [
      append('1'),
      { enhance: append('2') },
      { sync: true, enhance: append('3') },
    ]);

    expect(getText(result)).toBe('const a = 1;123');
  });

  it('records a name only once', () => {
    const root = makeRoot(['annotate']);

    recordEnhancerApplied(root, { name: 'annotate', enhance: append('!') });

    expect(root.data?.appliedEnhancers).toEqual(['annotate']);
  });
});

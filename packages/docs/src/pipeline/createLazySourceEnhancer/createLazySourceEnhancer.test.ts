import { describe, it, expect, vi } from 'vitest';
import { createLazySourceEnhancer } from './createLazySourceEnhancer';
import type { LoadSourceEnhancer } from './createLazySourceEnhancer';
import { applyEnhancers } from '../loadIsomorphicCodeVariant/runSourceEnhancers';
import type {
  HastRoot,
  SourceEnhancer,
  SourceEnhancerFunction,
  SyncSourceEnhancerObject,
} from '../../CodeHighlighter/types';

function makeRoot(): HastRoot {
  return { type: 'root', children: [{ type: 'text', value: 'const a = 1;' }] };
}

/** Counts the times it ran on a root. */
function countLines(root: HastRoot): HastRoot {
  return { ...root, data: { ...root.data, totalLines: (root.data?.totalLines ?? 0) + 1 } };
}

/** An eager enhancer that counts the times it ran on a root. */
const countPass: SyncSourceEnhancerObject = {
  name: 'countPass',
  sync: true,
  enhance: countLines,
};

describe('createLazySourceEnhancer', () => {
  it('gives the enhancer its name', () => {
    const enhancer = createLazySourceEnhancer('countPass', async () => countPass);

    expect(enhancer.name).toBe('countPass');
  });

  it('is not sync, so it never runs while server rendering or hydrating', () => {
    const enhancer = createLazySourceEnhancer('countPass', async () => countPass);

    expect('sync' in enhancer).toBe(false);
  });

  it('requires a name', () => {
    expect(() => createLazySourceEnhancer('', async () => countPass)).toThrow(
      'createLazySourceEnhancer needs a name',
    );
  });

  it('returns a promise before it has loaded and the enhanced root after', async () => {
    const enhancer = createLazySourceEnhancer('countPass', async () => countPass);

    const cold = enhancer.enhance(makeRoot(), undefined, 'a.ts');
    expect(cold).toBeInstanceOf(Promise);
    expect(await cold).toEqual(countLines(makeRoot()));

    const warm = enhancer.enhance(makeRoot(), undefined, 'a.ts');
    expect(warm).not.toBeInstanceOf(Promise);
    expect(warm).toEqual(countLines(makeRoot()));
  });

  it('passes the root, comments and file name to the loaded enhancer', async () => {
    const enhance = vi.fn(countLines);
    const enhancer = createLazySourceEnhancer('countPass', async () => ({ ...countPass, enhance }));
    const root = makeRoot();

    await enhancer.enhance(root, { 1: ['@highlight'] }, 'a.ts');

    expect(enhance).toHaveBeenCalledWith(root, { 1: ['@highlight'] }, 'a.ts');
  });

  it('loads once for every call, including calls made while it loads', async () => {
    const load = vi.fn(async () => countPass);
    const enhancer = createLazySourceEnhancer('countPass', load);

    await Promise.all([
      enhancer.enhance(makeRoot(), undefined, 'a.ts'),
      enhancer.enhance(makeRoot(), undefined, 'b.ts'),
      enhancer.preload(),
    ]);
    enhancer.enhance(makeRoot(), undefined, 'c.ts');

    expect(load).toHaveBeenCalledTimes(1);
  });

  it('keeps a separate cache for each enhancer', async () => {
    const first = createLazySourceEnhancer('countPass', async () => countPass);
    const second = createLazySourceEnhancer('countPass', async () => countPass);

    await first.preload();

    expect(first.enhance(makeRoot(), undefined, 'a.ts')).not.toBeInstanceOf(Promise);
    expect(second.enhance(makeRoot(), undefined, 'a.ts')).toBeInstanceOf(Promise);
  });

  it('runs synchronously after preload', async () => {
    const enhancer = createLazySourceEnhancer('countPass', async () => countPass);

    await enhancer.preload();

    expect(enhancer.enhance(makeRoot(), undefined, 'a.ts')).not.toBeInstanceOf(Promise);
  });

  it('accepts a module whose default export is the enhancer', async () => {
    const enhancer = createLazySourceEnhancer('countPass', async () => ({ default: countPass }));

    expect(await enhancer.enhance(makeRoot(), undefined, 'a.ts')).toEqual(countLines(makeRoot()));
  });

  describe('loading something that is not an enhancer', () => {
    it('rejects with an error naming the lazy enhancer when the module has no default export', async () => {
      const moduleWithoutDefault = {} as { default: SourceEnhancer };
      const enhancer = createLazySourceEnhancer('countPass', async () => moduleWithoutDefault);

      await expect(enhancer.enhance(makeRoot(), undefined, 'a.ts')).rejects.toThrow(
        'createLazySourceEnhancer: "countPass" loaded neither a source enhancer nor a module whose default export is one',
      );
    });

    it('uses the default export of a module that also exports an enhance function', async () => {
      const namedEnhance = vi.fn(countLines);
      const moduleNamespace = { enhance: namedEnhance, default: countPass };
      const enhancer = createLazySourceEnhancer('countPass', async () => moduleNamespace);

      expect(await enhancer.enhance(makeRoot(), undefined, 'a.ts')).toEqual(countLines(makeRoot()));
      expect(namedEnhance).not.toHaveBeenCalled();
    });

    it("doesn't take a module namespace with a named enhance export for the enhancer", async () => {
      const moduleNamespace = Object.defineProperty({ enhance: countLines }, Symbol.toStringTag, {
        value: 'Module',
      });
      const enhancer = createLazySourceEnhancer('countPass', async () => moduleNamespace);

      await expect(enhancer.enhance(makeRoot(), undefined, 'a.ts')).rejects.toThrow(
        'loaded neither a source enhancer nor a module whose default export is one',
      );
    });
  });

  describe('loading an enhancer written as a plain function', () => {
    const countPassFunction: SourceEnhancerFunction = (root) => countLines(root);

    it('runs it', async () => {
      const enhancer = createLazySourceEnhancer('countPass', async () => countPassFunction);

      expect(await enhancer.enhance(makeRoot(), undefined, 'a.ts')).toEqual(countLines(makeRoot()));
    });

    it('accepts a module whose default export is the function', async () => {
      const enhancer = createLazySourceEnhancer('countPass', async () => ({
        default: countPassFunction,
      }));

      expect(await enhancer.enhance(makeRoot(), undefined, 'a.ts')).toEqual(countLines(makeRoot()));
    });

    it('warns when its deprecated enhancerName is another name', async () => {
      const named: SourceEnhancerFunction = (root) => countLines(root);
      named.enhancerName = 'countPass';
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        const enhancer = createLazySourceEnhancer('annotate', async () => named);

        await enhancer.preload();

        expect(warn).toHaveBeenCalledWith(
          expect.stringContaining('"annotate" loaded an enhancer named "countPass"'),
        );
      } finally {
        warn.mockRestore();
      }
    });
  });

  it('loads again after reset', async () => {
    const load = vi.fn(async () => countPass);
    const enhancer = createLazySourceEnhancer('countPass', load);
    await enhancer.preload();

    enhancer.reset();

    expect(enhancer.enhance(makeRoot(), undefined, 'a.ts')).toBeInstanceOf(Promise);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('tries loading again on the next call when a load fails', async () => {
    const load = vi
      .fn<() => Promise<SourceEnhancer>>()
      .mockRejectedValueOnce(new Error('chunk failed'))
      .mockResolvedValue(countPass);
    const enhancer = createLazySourceEnhancer('countPass', load);

    await expect(enhancer.enhance(makeRoot(), undefined, 'a.ts')).rejects.toThrow('chunk failed');

    expect(await enhancer.enhance(makeRoot(), undefined, 'a.ts')).toEqual(countLines(makeRoot()));
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('tries loading again when the loader throws before returning a promise', async () => {
    const load = vi
      .fn<LoadSourceEnhancer>()
      .mockImplementationOnce(() => {
        throw new Error('loader failed');
      })
      .mockResolvedValue(countPass);
    const enhancer = createLazySourceEnhancer('countPass', load);

    await expect(enhancer.enhance(makeRoot(), undefined, 'a.ts')).rejects.toThrow('loader failed');

    expect(await enhancer.enhance(makeRoot(), undefined, 'a.ts')).toEqual(countLines(makeRoot()));
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('warns when the loaded enhancer has another name', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const enhancer = createLazySourceEnhancer('annotate', async () => countPass);

      await enhancer.preload();

      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('"annotate" loaded an enhancer named "countPass"'),
      );
    } finally {
      warn.mockRestore();
    }
  });

  describe('in the enhancer pipeline', () => {
    it('records itself in appliedEnhancers', async () => {
      const enhancer = createLazySourceEnhancer('countPass', async () => countPass);

      const enhanced: HastRoot = await applyEnhancers(makeRoot(), undefined, 'a.ts', [enhancer]);

      expect(enhanced.data?.appliedEnhancers).toEqual(['countPass']);
    });

    it('never runs again on a root the eager enhancer already ran on, and never loads', async () => {
      const load = vi.fn(async () => countPass);
      const enhancer = createLazySourceEnhancer('countPass', load);
      const enhancedOnServer = await applyEnhancers(makeRoot(), undefined, 'a.ts', [countPass]);

      const enhanced: HastRoot = await applyEnhancers(enhancedOnServer, undefined, 'a.ts', [
        enhancer,
      ]);

      expect(enhanced.data?.totalLines).toBe(1);
      expect(load).not.toHaveBeenCalled();
    });
  });
});

import { describe, it, expect } from 'vitest';
import { reduceContentFrameState } from './contentFrameState';
import type { ContentFrameState } from './contentFrameState';

const loading: ContentFrameState = {
  variants: ['Herbs', 'Shrubs'],
  selectedVariant: 'Herbs',
  loading: true,
};

describe('reduceContentFrameState', () => {
  it('takes the variants and the selection of a content that reports', () => {
    expect(
      reduceContentFrameState(loading, {
        variants: ['Herbs', 'Shrubs'],
        selectedVariant: 'Shrubs',
      }),
    ).toEqual({ variants: ['Herbs', 'Shrubs'], selectedVariant: 'Shrubs', loading: false });
  });

  it('is loaded once the content reports, even with nothing else changed', () => {
    const loaded = reduceContentFrameState(loading, {
      variants: ['Herbs', 'Shrubs'],
      selectedVariant: 'Herbs',
    });
    expect(loaded.loading).toBe(false);
  });

  it('keeps the same state for a report that changes nothing', () => {
    const loaded = reduceContentFrameState(loading, {
      variants: ['Herbs', 'Shrubs'],
      selectedVariant: 'Shrubs',
    });
    expect(
      reduceContentFrameState(loaded, { variants: ['Herbs', 'Shrubs'], selectedVariant: 'Shrubs' }),
    ).toBe(loaded);
  });

  it('takes other variants, or another order of them', () => {
    const loaded = reduceContentFrameState(loading, {
      variants: ['Herbs', 'Shrubs'],
      selectedVariant: 'Herbs',
    });
    expect(
      reduceContentFrameState(loaded, { variants: ['Shrubs', 'Herbs'], selectedVariant: 'Herbs' })
        .variants,
    ).toEqual(['Shrubs', 'Herbs']);
  });

  it('keeps the variant on show, and is loading again, once the content unmounts', () => {
    const loaded = reduceContentFrameState(loading, {
      variants: ['Herbs', 'Shrubs'],
      selectedVariant: 'Shrubs',
    });
    expect(reduceContentFrameState(loaded, null)).toEqual({ ...loaded, loading: true });
    expect(reduceContentFrameState(loading, null)).toBe(loading);
  });
});

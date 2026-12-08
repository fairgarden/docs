import { describe, it, expect } from 'vitest';
import { reduceContentFrameState } from './contentFrameState';
import type { ContentFrameState } from './contentFrameState';

const initial: ContentFrameState = { content: null, selectable: false };
const herbs = { variants: ['Herbs', 'Shrubs'], selectedVariant: 'Herbs' };
const shrubs = { variants: ['Herbs', 'Shrubs'], selectedVariant: 'Shrubs' };

describe('reduceContentFrameState', () => {
  it('has nothing from the content before it reports', () => {
    expect(reduceContentFrameState(initial, null)).toBe(initial);
  });

  it('takes the variants and the selection of a content that reports', () => {
    expect(reduceContentFrameState(initial, shrubs)).toEqual({ content: shrubs, selectable: true });
  });

  it('keeps the same state for a report that changes nothing', () => {
    const reported = reduceContentFrameState(initial, shrubs);
    expect(reduceContentFrameState(reported, { ...shrubs, variants: [...shrubs.variants] })).toBe(
      reported,
    );
  });

  it('takes another selection, other variants, or another order of them', () => {
    const reported = reduceContentFrameState(initial, herbs);
    expect(reduceContentFrameState(reported, shrubs).content).toEqual(shrubs);
    expect(
      reduceContentFrameState(reported, { ...herbs, variants: ['Shrubs', 'Herbs'] }).content
        ?.variants,
    ).toEqual(['Shrubs', 'Herbs']);
  });

  it('keeps what the content showed, but selects no more, once it unmounts', () => {
    const reported = reduceContentFrameState(initial, shrubs);
    expect(reduceContentFrameState(reported, null)).toEqual({ content: shrubs, selectable: false });
  });
});

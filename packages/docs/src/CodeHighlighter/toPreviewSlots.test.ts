import * as React from 'react';
import { describe, it, expect } from 'vitest';
import { PreviewSlot } from './PreviewSlot';
import { toPreviewSlot, toPreviewSlots } from './toPreviewSlots';

describe('toPreviewSlot', () => {
  it('puts a component in a slot keyed by its variant', () => {
    const component = React.createElement('i');
    const slot = toPreviewSlot('Herbs', component) as React.ReactElement<{
      variant: string;
      children: React.ReactNode;
    }>;
    expect(slot.type).toBe(PreviewSlot);
    expect(slot.key).toBe('Herbs');
    expect(slot.props.variant).toBe('Herbs');
    expect(slot.props.children).toBe(component);
  });

  it.each([null, undefined, false, '', 0])('leaves %j as it is', (component) => {
    expect(toPreviewSlot('Herbs', component)).toBe(component);
  });
});

describe('toPreviewSlots', () => {
  it('slots each variant', () => {
    const slots = toPreviewSlots({ Herbs: React.createElement('i'), Shrubs: null });
    expect((slots?.Herbs as React.ReactElement).type).toBe(PreviewSlot);
    expect(slots?.Shrubs).toBeNull();
  });

  it('passes no components through', () => {
    expect(toPreviewSlots(undefined)).toBeUndefined();
  });
});

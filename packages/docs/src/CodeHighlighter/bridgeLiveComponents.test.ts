import * as React from 'react';
import { describe, it, expect } from 'vitest';
import { bridgeLiveComponents } from './bridgeLiveComponents';

function Runner(_props: { fallback?: React.ReactNode }) {
  return null;
}

/** The node as an element with the given props, or a failed test. */
function toElement<P>(node: React.ReactNode) {
  if (!React.isValidElement<P>(node)) {
    throw new Error('Expected an element');
  }
  return node;
}

describe('bridgeLiveComponents', () => {
  it('gives the build-time components while no preview is live', () => {
    const components = { Herbs: React.createElement('i') };
    expect(bridgeLiveComponents(components, undefined)).toBe(components);
  });

  it('renders a live preview over its build-time one, and keeps the other variants', () => {
    const herbs = React.createElement('i');
    const shrubs = React.createElement('b');
    const bridged = bridgeLiveComponents(
      { Herbs: herbs, Shrubs: shrubs },
      { Herbs: React.createElement(Runner) },
    );
    expect(bridged?.Shrubs).toBe(shrubs);

    // The build-time preview shows while the runner loads, and if its first render throws.
    const boundary = toElement<{ fallback: React.ReactNode; children: React.ReactNode }>(
      bridged?.Herbs,
    );
    expect(boundary.type).toBe(React.Suspense);
    expect(boundary.key).toBe('Herbs');
    expect(boundary.props.fallback).toBe(herbs);
    const runner = toElement<{ fallback: React.ReactNode }>(boundary.props.children);
    expect(runner.type).toBe(Runner);
    expect(runner.props.fallback).toBe(herbs);
  });

  it('renders a live preview of a variant that has no build-time one', () => {
    const bridged = bridgeLiveComponents(undefined, { Herbs: 'live' });
    const boundary = toElement<{ fallback: React.ReactNode; children: React.ReactNode }>(
      bridged?.Herbs,
    );
    expect(boundary.props.fallback).toBeNull();
    expect(boundary.props.children).toBe('live');
  });
});

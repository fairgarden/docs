/**
 * @vitest-environment jsdom
 */
import * as React from 'react';
import { describe, it, expect, beforeAll } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { ContentFrameChannelContext } from './ContentFrameContext';
import { ContentFrameProvider } from './ContentFrameProvider';
import { useContentFrame } from './useContentFrame';

beforeAll(() => {
  // Lets `act` flush effects and updates.
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

/** Shows what a frame reads. */
function Frame() {
  const { variants, selectedVariant, selectVariant, hasComponent } = useContentFrame();
  return (
    <p data-testid="frame">
      {variants.join(' ')} | {selectedVariant} | {selectVariant ? 'selectable' : 'fixed'} |{' '}
      {hasComponent ? 'preview' : 'no preview'}
    </p>
  );
}

/** The highlighter's side: hands the test the channel, and counts how often it renders. */
function createHighlighter() {
  const seen: { renders: number; channel?: React.ContextType<typeof ContentFrameChannelContext> } =
    { renders: 0 };
  function Channel() {
    const channel = React.useContext(ContentFrameChannelContext);
    React.useEffect(() => {
      seen.channel = channel;
    }, [channel]);
    return null;
  }
  function Highlighter() {
    return (
      <React.Profiler
        id="highlighter"
        onRender={() => {
          seen.renders += 1;
        }}
      >
        <Channel />
      </React.Profiler>
    );
  }
  return { Highlighter: React.memo(Highlighter), seen };
}

describe('ContentFrameProvider', () => {
  it('shows the variants and the initial variant it is given, until the content reports', () => {
    const view = render(
      <ContentFrameProvider variants={['Herbs', 'Shrubs']} initialVariant="Herbs">
        <Frame />
      </ContentFrameProvider>,
    );
    expect(screen.getByTestId('frame').textContent).toBe(
      'Herbs Shrubs | Herbs | fixed | no preview',
    );

    view.rerender(
      <ContentFrameProvider
        variants={['Herbs', 'Shrubs', 'Trees']}
        initialVariant="Shrubs"
        components={{ Shrubs: 'shrubs' }}
      >
        <Frame />
      </ContentFrameProvider>,
    );
    expect(screen.getByTestId('frame').textContent).toBe(
      'Herbs Shrubs Trees | Shrubs | fixed | preview',
    );
  });

  it('shows what the content reports, without rendering the highlighter again', () => {
    const { Highlighter, seen } = createHighlighter();
    const selected: (string | null)[] = [];
    render(
      <ContentFrameProvider variants={['Herbs', 'Shrubs']} initialVariant="Herbs">
        <Frame />
        <Highlighter />
      </ContentFrameProvider>,
    );
    expect(seen.renders).toBe(1);

    act(() =>
      seen.channel?.report({
        variants: ['Herbs', 'Shrubs'],
        selectedVariant: 'Shrubs',
        selectVariant: (variant) => selected.push(variant),
      }),
    );
    expect(screen.getByTestId('frame').textContent).toBe(
      'Herbs Shrubs | Shrubs | selectable | no preview',
    );
    expect(seen.renders).toBe(1);
  });
});

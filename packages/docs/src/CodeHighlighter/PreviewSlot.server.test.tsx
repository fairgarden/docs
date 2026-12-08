/**
 * The server render of a `PreviewSlot`: no `window`, so the slot renders the component
 * inline, in the same container markup the browser ends up with. `PreviewSlot.test.tsx`
 * hydrates this HTML.
 */
import * as ReactDOMServer from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import { createContentPage, createLoadingPage, makePreview } from './PreviewSlot.testUtils';

describe('PreviewSlot on the server', () => {
  it('renders the component inline, in the slot and its container', () => {
    expect(
      ReactDOMServer.renderToString(createLoadingPage(makePreview().Preview)),
    ).toMatchInlineSnapshot(
      `"<div data-testid="loading"><fg-preview-slot style="display:contents"><fg-preview style="display:contents"><span data-testid="preview" data-id="1">preview</span></fg-preview></fg-preview-slot></div>"`,
    );
  });

  it('renders the component inline in the content of a highlighter with no fallback', () => {
    expect(
      ReactDOMServer.renderToString(createContentPage(makePreview().Preview)),
    ).toMatchInlineSnapshot(
      `"<div data-testid="content"><fg-preview-slot style="display:contents"><fg-preview style="display:contents"><span data-testid="preview" data-id="1">preview</span></fg-preview></fg-preview-slot></div>"`,
    );
  });

  it('renders the same for a highlighter that skips its fallback', () => {
    expect(
      ReactDOMServer.renderToString(
        createContentPage(makePreview().Preview, { skipFallback: true }),
      ),
    ).toBe(ReactDOMServer.renderToString(createContentPage(makePreview().Preview)));
  });
});

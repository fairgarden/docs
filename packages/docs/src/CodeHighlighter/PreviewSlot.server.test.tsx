/**
 * The server render of a `PreviewSlot`: no `window`, so the slot renders the component
 * inline, in the same container markup the browser ends up with. The HTML is kept as a
 * file snapshot, which the hydration tests in `PreviewSlot.test.tsx` hydrate.
 */
import * as ReactDOMServer from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import { createLoadingPage, makePreview } from './PreviewSlot.testUtils';

/** The HTML the server renders for the loading page, with a fresh preview. */
function loadingPageHtml(): string {
  return ReactDOMServer.renderToString(createLoadingPage(makePreview().Preview));
}

describe('PreviewSlot on the server', () => {
  it('renders the component inline, in the slot and its container', async () => {
    expect(loadingPageHtml()).toMatch(
      /<span data-preview-slot="" style="display:contents"><span data-preview-container="" style="display:contents"><span data-testid="preview" data-id="1">preview<\/span><\/span><\/span>/,
    );
    await expect(loadingPageHtml()).toMatchFileSnapshot('./__snapshots__/PreviewSlot.server.html');
  });
});

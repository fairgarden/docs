/**
 * What only a browser shows of a `PreviewSlot`: a preview's CSS animations, which the
 * browser starts over for the client's copy of the server's HTML and for a preview that
 * moves to another slot, and what a click on the server's HTML does by default.
 */
import * as React from 'react';
import * as ReactDOMClient from 'react-dom/client';
import { describe, it, expect, onTestFinished, vi } from 'vitest';
import { HeldPage, createLoadingPage } from './PreviewSlot.testUtils';

// Two seconds of fading in: an entrance that plays again shows as a see-through preview.
const STYLES = `
  @keyframes fg-test-entrance { from { opacity: 0; } }
  .fg-test-entrance { animation: fg-test-entrance 2s linear backwards; }
`;

function Petal() {
  return (
    <span data-testid="preview" className="fg-test-entrance">
      petal
    </span>
  );
}

// The server's HTML for `createLoadingPage(Petal)`.
const SERVER_HTML =
  '<div data-testid="loading"><div data-preview-slot="" style="display:contents"><div data-preview="" style="display:contents"><span data-testid="preview" class="fg-test-entrance">petal</span></div></div></div>';

/** A page with the test's animation, holding `html`, and removed after the test. */
function addPage(html = '') {
  const style = document.createElement('style');
  style.textContent = STYLES;
  const page = document.createElement('div');
  page.innerHTML = html;
  document.head.append(style);
  document.body.append(page);
  onTestFinished(() => {
    style.remove();
    page.remove();
  });
  return page;
}

/** Lets the reader watch the entrance to its end. */
function finishEntrance(page: Element) {
  for (const animation of page.getAnimations({ subtree: true })) {
    animation.finish();
  }
}

/** Watches each frame for a preview that fades in again; returns the faintest it got. */
function watchPreviews(page: Element) {
  let faintest = 1;
  let frame = 0;
  const watch = () => {
    for (const preview of page.querySelectorAll('[data-testid="preview"]')) {
      faintest = Math.min(faintest, Number(getComputedStyle(preview).opacity));
    }
    frame = requestAnimationFrame(watch);
  };
  watch();
  onTestFinished(() => cancelAnimationFrame(frame));
  return () => faintest;
}

/** A few frames, for an animation that started over to show. */
function waitForFrames() {
  return new Promise<void>((done) => {
    setTimeout(done, 150);
  });
}

function Toggle() {
  const [on, setOn] = React.useState(false);
  return (
    <label data-testid="preview">
      <input type="checkbox" checked={on} onChange={(event) => setOn(event.target.checked)} />
      {on ? 'on' : 'off'}
    </label>
  );
}

// The server's HTML for `createLoadingPage(Toggle)`.
const TOGGLE_SERVER_HTML =
  '<div data-testid="loading"><div data-preview-slot="" style="display:contents"><div data-preview="" style="display:contents"><label data-testid="preview"><input type="checkbox"/>off</label></div></div></div>';

describe('PreviewSlot in a browser', () => {
  it('ticks the box of the component for a click on the box in the server HTML', async () => {
    const page = addPage(TOGGLE_SERVER_HTML);
    const serverBox = page.querySelector('input');
    const root = ReactDOMClient.hydrateRoot(page, createLoadingPage(Toggle));
    onTestFinished(() => root.unmount());
    // The page has yet to hydrate: this is the server's box, which nothing listens to.
    serverBox?.click();

    await vi.waitFor(() => {
      const box = page.querySelector('input');
      expect(box).not.toBe(serverBox);
      expect(box?.checked).toBe(true);
    });
    expect(page.querySelector('[data-testid="preview"]')?.textContent).toBe('on');
  });

  it('plays no entrance again when the browser mounts a component over the server HTML', async () => {
    const page = addPage(SERVER_HTML);
    const serverPreview = page.querySelector('[data-testid="preview"]');
    finishEntrance(page);
    const getFaintest = watchPreviews(page);

    const root = ReactDOMClient.hydrateRoot(page, createLoadingPage(Petal));
    onTestFinished(() => root.unmount());
    await vi.waitFor(() => {
      const previews = page.querySelectorAll('[data-testid="preview"]');
      expect(previews).toHaveLength(1);
      expect(previews[0]).not.toBe(serverPreview);
    });
    await waitForFrames();
    expect(getFaintest()).toBe(1);
  });

  it('carries an entrance still playing in the server HTML on, in the component', async () => {
    const page = addPage(SERVER_HTML);
    const serverPreview = page.querySelector('[data-testid="preview"]');
    const [entrance] = serverPreview?.getAnimations() ?? [];
    entrance.currentTime = 1000;

    const root = ReactDOMClient.hydrateRoot(page, createLoadingPage(Petal));
    onTestFinished(() => root.unmount());
    await vi.waitFor(() => {
      expect(page.querySelector('[data-testid="preview"]')).not.toBe(serverPreview);
    });
    const [carried] = page.querySelector('[data-testid="preview"]')?.getAnimations() ?? [];
    expect(Number(carried.currentTime)).toBeGreaterThanOrEqual(1000);
  });

  it('plays no entrance again when the content replaces the loading state', async () => {
    const page = addPage();
    const root = ReactDOMClient.createRoot(page);
    onTestFinished(() => root.unmount());
    root.render(<HeldPage Preview={Petal} swap={false} />);
    await vi.waitFor(() => {
      expect(page.querySelector('[data-testid="loading"] [data-testid="preview"]')).not.toBeNull();
    });
    const preview = page.querySelector('[data-testid="preview"]');
    finishEntrance(page);
    const getFaintest = watchPreviews(page);

    root.render(<HeldPage Preview={Petal} swap />);
    await vi.waitFor(() => {
      expect(page.querySelector('[data-testid="content"] [data-testid="preview"]')).toBe(preview);
    });
    await waitForFrames();
    expect(getFaintest()).toBe(1);
  });
});

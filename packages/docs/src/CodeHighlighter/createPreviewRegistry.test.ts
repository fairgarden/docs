/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, onTestFinished, vi } from 'vitest';
import { createPreviewRegistry, observeRemoval } from './createPreviewRegistry';

interface Shown {
  variant: string;
  slot: HTMLElement;
  container: HTMLElement;
  covered: boolean;
}

/**
 * A registry that records what it asks its host to show and hide. Asked to show a
 * component now, it calls `mountNow` with the component's container, as a host that
 * renders the component there would.
 */
function createRecordingRegistry(
  mountNow: (variant: string, container: HTMLElement) => void = () => {},
) {
  const shown: Shown[] = [];
  const hidden: string[] = [];
  const registry = createPreviewRegistry({
    show: (variant, slot, container, covered) => {
      shown.push({ variant, slot, container, covered });
    },
    showNow: (variant, slot, container) => {
      mountNow(variant, container);
    },
    hide: (variant) => {
      hidden.push(variant);
    },
  });
  onTestFinished(() => registry.dispose());
  return { registry, shown, hidden };
}

// The server's HTML for a component that is one button, in its container.
const SERVER_BUTTON = '<div data-preview=""><p><button>server</button></p></div>';

/** Renders the component's button into its container, counting the clicks on it. */
function mountButton(container: HTMLElement) {
  const clicks: MouseEvent[] = [];
  container.innerHTML = '<p><button>client</button></p>';
  const button = container.querySelector('button');
  button?.addEventListener('click', (event) => clicks.push(event));
  return { button, clicks };
}

/** A slot on the page, as a `PreviewSlot` leaves it, holding the given server HTML. */
function addSlot(html = '') {
  const slot = document.createElement('div');
  slot.setAttribute('data-preview-slot', '');
  slot.innerHTML = html;
  document.body.append(slot);
  onTestFinished(() => slot.remove());
  return slot;
}

/** Waits until the registry's checks after a commit have run. */
function afterCommit() {
  return new Promise<void>((done) => {
    setTimeout(done, 10);
  });
}

describe('createPreviewRegistry', () => {
  it('shows a variant in the slot that registers, its container ahead of the server HTML', () => {
    const { registry, shown } = createRecordingRegistry();
    const slot = addSlot('<b>server</b>');
    registry.register('Herbs', slot);

    expect(shown).toHaveLength(1);
    expect(shown[0].variant).toBe('Herbs');
    expect(shown[0].slot).toBe(slot);
    expect(shown[0].container.hasAttribute('data-preview')).toBe(true);
    expect(Array.from(slot.childNodes, (node) => node.nodeName)).toEqual(['DIV', 'B']);
  });

  it('clears the server HTML once the component is ready', () => {
    const { registry, shown } = createRecordingRegistry();
    const slot = addSlot('<b>server</b>');
    registry.register('Herbs', slot);
    registry.markReady('Herbs');
    expect(Array.from(slot.childNodes)).toEqual([shown[0].container]);
  });

  it('replaces what a new slot holds when a ready component moves into it', () => {
    const { registry, shown } = createRecordingRegistry();
    const from = addSlot();
    const to = addSlot('<b>server</b>');
    registry.register('Herbs', from);
    registry.markReady('Herbs');
    registry.unregister('Herbs', from);
    registry.register('Herbs', to);
    expect(Array.from(to.childNodes)).toEqual([shown[0].container]);
  });

  it('shows a variant in the first of its slots in the document, whatever order they register in', () => {
    const { registry, shown } = createRecordingRegistry();
    const first = addSlot();
    const second = addSlot();
    registry.register('Herbs', second);
    registry.register('Herbs', first);
    expect(shown.at(-1)?.slot).toBe(first);
    expect(first.firstChild).toBe(shown[0].container);
    expect(second.childNodes).toHaveLength(0);
  });

  it('never moves the container into a slot inside it', () => {
    const { registry, shown } = createRecordingRegistry();
    const slot = addSlot();
    registry.register('Herbs', slot);
    const { container } = shown[0];
    const inner = document.createElement('div');
    container.append(inner);
    registry.unregister('Herbs', slot);
    registry.register('Herbs', inner);
    expect(slot.firstChild).toBe(container);
  });

  it('takes the server HTML along when a component that is not ready moves to an empty slot', () => {
    const { registry, shown } = createRecordingRegistry();
    const from = addSlot('<b>server</b>');
    const to = addSlot();
    registry.register('Herbs', from);
    registry.unregister('Herbs', from);
    registry.register('Herbs', to);
    expect(Array.from(to.childNodes, (node) => node.nodeName)).toEqual(['DIV', 'B']);

    registry.markReady('Herbs');
    expect(Array.from(to.childNodes)).toEqual([shown[0].container]);
  });

  it('leaves the server HTML behind for a slot that holds its own', () => {
    const { registry } = createRecordingRegistry();
    const from = addSlot('<b>server</b>');
    const to = addSlot('<i>own</i>');
    registry.register('Herbs', from);
    registry.unregister('Herbs', from);
    registry.register('Herbs', to);
    expect(Array.from(to.childNodes, (node) => node.nodeName)).toEqual(['DIV', 'I']);
  });

  it('shows a variant as covered only where the server HTML shows in its place', () => {
    const { registry, shown } = createRecordingRegistry();
    registry.register('Herbs', addSlot('<b>server</b>'));
    registry.register('Shrubs', addSlot());
    expect(shown.map((entry) => entry.covered)).toEqual([true, false]);
  });

  it('shows a variant as covered until its component is ready', () => {
    const { registry, shown } = createRecordingRegistry();
    const from = addSlot('<b>server</b>');
    const to = addSlot();
    registry.register('Herbs', from);
    registry.unregister('Herbs', from);
    registry.register('Herbs', to);
    registry.markReady('Herbs');
    registry.unregister('Herbs', to);
    registry.register('Herbs', from);
    expect(shown.map((entry) => entry.covered)).toEqual([true, true, false]);
  });

  it('keeps the server HTML again for a component it has forgotten', () => {
    const { registry, shown } = createRecordingRegistry();
    const slot = addSlot();
    registry.register('Herbs', slot);
    registry.markReady('Herbs');
    registry.unregister('Herbs', slot);
    registry.forget('Herbs');

    const next = addSlot('<b>server</b>');
    registry.register('Herbs', next);
    expect(Array.from(next.childNodes, (node) => node.nodeName)).toEqual(['DIV', 'B']);
    expect(shown.at(-1)?.covered).toBe(true);
  });

  it('shows a covered component now for a click on the server HTML, and clicks the component there', () => {
    let client: ReturnType<typeof mountButton> | undefined;
    const { registry } = createRecordingRegistry((variant, container) => {
      client = mountButton(container);
      registry.markReady(variant);
    });
    const slot = addSlot(SERVER_BUTTON);
    const serverButton = slot.querySelector('button');
    registry.register('Herbs', slot);

    const click = new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true });
    serverButton?.dispatchEvent(click);
    // The component's button got the click, as the reader made it, and the server's is gone.
    expect(client?.clicks).toHaveLength(1);
    expect(client?.clicks[0].ctrlKey).toBe(true);
    expect(click.defaultPrevented).toBe(true);
    expect(serverButton?.isConnected).toBe(false);
  });

  it('leaves a click to the server HTML while the component is still not ready', () => {
    let asked = 0;
    const { registry } = createRecordingRegistry(() => {
      asked += 1;
    });
    const slot = addSlot(SERVER_BUTTON);
    registry.register('Herbs', slot);

    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    slot.querySelector('button')?.dispatchEvent(click);
    expect(asked).toBe(1);
    expect(click.defaultPrevented).toBe(false);
  });

  it('leaves the clicks on a component that is ready to the component', () => {
    let asked = 0;
    const { registry, shown } = createRecordingRegistry(() => {
      asked += 1;
    });
    const slot = addSlot(SERVER_BUTTON);
    registry.register('Herbs', slot);
    const { button, clicks } = mountButton(shown[0].container);
    registry.markReady('Herbs');

    button?.click();
    expect(asked).toBe(0);
    expect(clicks).toHaveLength(1);
  });

  it('moves the focus from the server HTML to the component once it is ready', () => {
    const { registry, shown } = createRecordingRegistry();
    const slot = addSlot(SERVER_BUTTON);
    slot.querySelector('button')?.focus();
    registry.register('Herbs', slot);
    const { button } = mountButton(shown[0].container);
    registry.markReady('Herbs');
    expect(document.activeElement).toBe(button);
  });

  it('hides a variant left without a slot once the commit is over, unless a slot takes it', async () => {
    const { registry, hidden } = createRecordingRegistry();
    const from = addSlot();
    const to = addSlot();
    registry.register('Herbs', from);
    registry.unregister('Herbs', from);
    registry.register('Herbs', to);
    await afterCommit();
    expect(hidden).toEqual([]);

    registry.unregister('Herbs', to);
    await afterCommit();
    expect(hidden).toEqual(['Herbs']);
  });

  it('cancels its pending checks when disposed', () => {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const { registry } = createRecordingRegistry();
    const slot = addSlot();
    registry.register('Herbs', slot);
    registry.unregister('Herbs', slot);
    expect(vi.getTimerCount()).toBe(1);
    registry.dispose();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('observeRemoval', () => {
  it('calls back once the node has left the document', async () => {
    const node = addSlot();
    let removals = 0;
    onTestFinished(
      observeRemoval(node, () => {
        removals += 1;
      }),
    );
    document.body.append(document.createElement('i'));
    await Promise.resolve();
    expect(removals).toBe(0);

    node.remove();
    await Promise.resolve();
    expect(removals).toBe(1);
  });

  it('calls back no more once stopped', async () => {
    const node = addSlot();
    let removals = 0;
    const stop = observeRemoval(node, () => {
      removals += 1;
    });
    stop();
    node.remove();
    await Promise.resolve();
    expect(removals).toBe(0);
  });
});

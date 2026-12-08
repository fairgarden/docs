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

/** A registry that records what it asks its host to show and hide. */
function createRecordingRegistry() {
  const shown: Shown[] = [];
  const hidden: string[] = [];
  const registry = createPreviewRegistry({
    show: (variant, slot, container, covered) => {
      shown.push({ variant, slot, container, covered });
    },
    hide: (variant) => {
      hidden.push(variant);
    },
  });
  onTestFinished(() => registry.dispose());
  return { registry, shown, hidden };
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

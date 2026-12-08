import { describe, it, expect, onTestFinished } from 'vitest';
import { carryAnimations, findCounterpart, readAnimations } from './carryAnimations';

// Ten seconds of fading in, so a test can tell how far along an animation is.
const STYLES = `
  @keyframes fg-test-fade { from { opacity: 0; } }
  .fg-test-fade { animation: fg-test-fade 10s linear backwards; }
  @keyframes fg-test-spin { to { rotate: 1turn; } }
  .fg-test-spin { animation: fg-test-spin 10s linear infinite; }
`;

/** Adds `html` to the page, in a tree of its own, with the test's animations. */
function addTree(html: string) {
  const style = document.createElement('style');
  style.textContent = STYLES;
  const root = document.createElement('div');
  root.innerHTML = html;
  document.head.append(style);
  document.body.append(root);
  onTestFinished(() => {
    style.remove();
    root.remove();
  });
  return root;
}

/** The one animation on the element with the given id under `root`. */
function getAnimation(root: Element, id: string) {
  const animations = root.querySelector(`[data-id="${id}"]`)?.getAnimations() ?? [];
  expect(animations).toHaveLength(1);
  return animations[0];
}

/** How many animations the element with the given id under `root` plays. */
function countAnimations(root: Element, id: string) {
  return root.querySelector(`[data-id="${id}"]`)?.getAnimations().length;
}

const PETALS = '<p><i data-id="one" class="fg-test-fade">one</i><b data-id="two">two</b></p>';

describe('carryAnimations', () => {
  it('puts an animation where the one it stands in for is', () => {
    const server = addTree(PETALS);
    getAnimation(server, 'one').currentTime = 4000;

    const client = addTree(PETALS);
    carryAnimations(client, readAnimations(server), (element) =>
      findCounterpart(element, client, server),
    );
    const time = Number(getAnimation(client, 'one').currentTime);
    expect(time).toBeGreaterThanOrEqual(4000);
    expect(time).toBeLessThan(5000);
  });

  it('finishes an animation that has finished on the element it stands in for', () => {
    const server = addTree(PETALS);
    getAnimation(server, 'one').finish();
    expect(countAnimations(server, 'one')).toBe(0);

    const client = addTree(PETALS);
    carryAnimations(client, readAnimations(server), (element) =>
      findCounterpart(element, client, server),
    );
    expect(countAnimations(client, 'one')).toBe(0);
    const one = client.querySelector('[data-id="one"]');
    expect(one && getComputedStyle(one).opacity).toBe('1');
  });

  it('leaves the animation of an element that stands in for none', () => {
    const server = addTree('<p></p>');
    const client = addTree(PETALS);
    carryAnimations(client, readAnimations(server), (element) =>
      findCounterpart(element, client, server),
    );
    expect(Number(getAnimation(client, 'one').currentTime)).toBeLessThan(1000);
  });

  it('leaves an endless animation that the element it stands in for does not play', () => {
    const server = addTree('<p><i data-id="one">one</i></p>');
    const client = addTree('<p><i data-id="one" class="fg-test-spin">one</i></p>');
    carryAnimations(client, readAnimations(server), (element) =>
      findCounterpart(element, client, server),
    );
    expect(getAnimation(client, 'one').playState).toBe('running');
  });

  it('puts the animations of a tree that left the document back where they were', () => {
    const tree = addTree(PETALS);
    getAnimation(tree, 'one').currentTime = 4000;
    const played = readAnimations(tree);

    // Leaving the document ends an element's animations: back in it, they start over.
    const parent = tree.parentNode;
    tree.remove();
    parent?.append(tree);
    expect(Number(getAnimation(tree, 'one').currentTime)).toBeLessThan(1000);

    carryAnimations(tree, played, (element) => element);
    expect(Number(getAnimation(tree, 'one').currentTime)).toBeGreaterThanOrEqual(4000);
  });
});

describe('findCounterpart', () => {
  it('finds the element at the same place in a tree of the same shape', () => {
    const tree = addTree(PETALS);
    const other = addTree(PETALS);
    const two = tree.querySelector('[data-id="two"]');
    expect(two && findCounterpart(two, tree, other)).toBe(other.querySelector('[data-id="two"]'));
    expect(findCounterpart(tree, tree, other)).toBe(other);
  });

  it('finds none where the other tree has another element, or none', () => {
    const tree = addTree(PETALS);
    const two = tree.querySelector('[data-id="two"]');
    expect(two && findCounterpart(two, tree, addTree('<p><i>one</i><i>two</i></p>'))).toBe(
      undefined,
    );
    expect(two && findCounterpart(two, tree, addTree('<p><i>one</i></p>'))).toBe(undefined);
  });
});

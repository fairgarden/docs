/**
 * Keeping a preview's CSS animations from playing again. The browser starts an
 * element's animations over when the element is new (the client's copy of a preview,
 * in place of the server's) and when it comes back into the document (a preview moved
 * from one slot to another), so an animation the reader has already watched, such as an
 * entrance, would play twice. These read how far each animation has played, and put the
 * animations that replace them at the same point.
 */

/** How far along each CSS animation is, by its element, then its name and pseudo-element. */
export type PlayedAnimations = Map<Element, Map<string, CSSNumberish>>;

interface CssAnimation {
  animation: CSSAnimation;
  target: Element;
  key: string;
}

/** The CSS animations under `root` that run on the document's clock. */
function getCssAnimations(root: Element): CssAnimation[] {
  // Without the Web Animations API the animations play again, as they did.
  if (typeof root.getAnimations !== 'function' || typeof CSSAnimation === 'undefined') {
    return [];
  }
  const found: CssAnimation[] = [];
  for (const animation of root.getAnimations({ subtree: true })) {
    const { effect } = animation;
    if (
      animation instanceof CSSAnimation &&
      animation.timeline instanceof DocumentTimeline &&
      effect instanceof KeyframeEffect &&
      effect.target
    ) {
      found.push({
        animation,
        target: effect.target,
        key: `${animation.animationName} ${effect.pseudoElement ?? ''}`,
      });
    }
  }
  return found;
}

/** Whether the animation ends: one that repeats forever can't be finished. */
function hasEnd(animation: CSSAnimation) {
  const end = animation.effect?.getComputedTiming().endTime;
  return typeof end === 'number' && Number.isFinite(end);
}

/** The CSS animations playing under `root`, and how far along each is. */
export function readAnimations(root: Element): PlayedAnimations {
  const played: PlayedAnimations = new Map();
  for (const { animation, target, key } of getCssAnimations(root)) {
    if (animation.currentTime !== null) {
      const times = played.get(target) ?? new Map<string, CSSNumberish>();
      times.set(key, animation.currentTime);
      played.set(target, times);
    }
  }
  return played;
}

/**
 * Puts each CSS animation under `root` where `played` has the same animation of the
 * element it stands in for, which `findSource` gives. An animation that element no
 * longer plays has finished there, so it finishes here. An element that stands in for
 * none is new, and keeps its animations.
 */
export function carryAnimations(
  root: Element,
  played: PlayedAnimations,
  findSource: (element: Element) => Element | undefined,
) {
  for (const { animation, target, key } of getCssAnimations(root)) {
    const source = findSource(target);
    if (source) {
      const time = played.get(source)?.get(key);
      if (time !== undefined) {
        animation.currentTime = time;
      } else if (hasEnd(animation)) {
        animation.finish();
      }
    }
  }
}

/**
 * The element under `otherRoot` at the place `element` has under `root`, when the two
 * trees have the same elements down to it: the server's copy of an element the client
 * rendered, or none where the two differ.
 */
export function findCounterpart(
  element: Element,
  root: Element,
  otherRoot: Element,
): Element | undefined {
  if (element === root) {
    return otherRoot;
  }
  const parent = element.parentElement;
  const otherParent = parent ? findCounterpart(parent, root, otherRoot) : undefined;
  if (!parent || !otherParent) {
    return undefined;
  }
  const other = otherParent.children[Array.prototype.indexOf.call(parent.children, element)];
  return other?.localName === element.localName ? other : undefined;
}

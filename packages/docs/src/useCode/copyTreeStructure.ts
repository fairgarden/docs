import type { Element, Root } from 'hast';

/**
 * Copies an element and every element under it, each with a new `children` array,
 * and a frame's precomputed `data.fallback` with a new array.
 */
function copyElement(element: Element): Element {
  const copy: Element = {
    ...element,
    children: element.children.map((child) =>
      child.type === 'element' ? copyElement(child) : child,
    ),
  };
  const data = element.data;
  if (data?.fallback) {
    copy.data = { ...data, fallback: [...data.fallback] };
  }
  return copy;
}

/**
 * Copies a tree's root, elements, `children` arrays and frame fallbacks, and keeps
 * every other value (text nodes, properties, or a handler an enhancer put in the tree)
 * as it is.
 *
 * An async enhancer can change, in place, the tree that is already on screen, and
 * `<Pre>` caches each frame's rendered output by its `children` array, or by its
 * `data.fallback` before it is highlighted. Only new arrays render such a change.
 * Unlike `structuredClone`, it never throws.
 */
export function copyTreeStructure(root: Root): Root {
  return {
    ...root,
    children: root.children.map((child) => (child.type === 'element' ? copyElement(child) : child)),
  };
}

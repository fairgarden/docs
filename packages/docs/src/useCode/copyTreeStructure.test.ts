import { describe, it, expect } from 'vitest';
import type { Element, ElementContent, Root } from 'hast';
import { copyTreeStructure } from './copyTreeStructure';

/** A root with one frame holding one line, which carries a handler. */
function makeTree() {
  const handler = () => {};
  const line: Element = {
    type: 'element',
    tagName: 'span',
    properties: { className: 'line' },
    children: [{ type: 'text', value: 'const a = 1;' }],
  };
  Object.assign(line.properties, { onClick: handler });
  const fallback: ElementContent[] = [{ type: 'text', value: 'const a = 1;' }];
  const frame: Element = {
    type: 'element',
    tagName: 'span',
    properties: { className: 'frame' },
    children: [line],
  };
  Object.assign(frame, { data: { fallback } });
  const root: Root = { type: 'root', children: [frame], data: { totalLines: 1 } };
  return { root, frame, line, handler, fallback };
}

/** The first child of `node`, as an element. */
function firstElement(node: Root | Element): Element {
  const child = node.children[0];
  if (child.type !== 'element') {
    throw new Error('expected an element');
  }
  return child;
}

describe('copyTreeStructure', () => {
  it('gives the root, every element and every children array a new identity', () => {
    const { root, frame, line } = makeTree();

    const copy = copyTreeStructure(root);
    const copiedFrame = firstElement(copy);
    const copiedLine = firstElement(copiedFrame);

    expect(copy).not.toBe(root);
    expect(copy.children).not.toBe(root.children);
    expect(copiedFrame).not.toBe(frame);
    expect(copiedFrame.children).not.toBe(frame.children);
    expect(copiedLine).not.toBe(line);
    expect(copiedLine.children).not.toBe(line.children);
  });

  it("gives a frame's precomputed fallback a new array with the same content", () => {
    const { root, fallback } = makeTree();

    const copiedFrame = firstElement(copyTreeStructure(root));

    expect(copiedFrame.data?.fallback).not.toBe(fallback);
    expect(copiedFrame.data?.fallback).toEqual(fallback);
  });

  it('keeps text nodes, properties and the values in them as they are', () => {
    const { root, line, handler } = makeTree();

    const copy = copyTreeStructure(root);
    const copiedLine = firstElement(firstElement(copy));

    expect(copiedLine.children[0]).toBe(line.children[0]);
    expect(copiedLine.properties).toBe(line.properties);
    expect((copiedLine.properties as { onClick?: unknown }).onClick).toBe(handler);
    expect(copy.data).toBe(root.data);
  });

  it("copies a tree that structuredClone can't, because of a handler in it", () => {
    const { root } = makeTree();

    expect(() => structuredClone(root)).toThrow();
    expect(() => copyTreeStructure(root)).not.toThrow();
  });
});

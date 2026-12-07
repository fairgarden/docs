import type { Html, Nodes, Paragraph, RootContent } from 'mdast';

const META_LINK_TEXTS = ['See Demo', 'See Setup', 'See Types'];

/**
 * Whether a node renders a component whose name contains `componentName`, written as JSX
 * (`<DemoButton />`) or as HTML, other than its `.Title` part.
 */
function rendersComponent(node: Nodes, componentName: 'Demo' | 'Types'): boolean {
  const isOpeningTag = (html: Html) =>
    html.value.includes(`<${componentName}`) && !html.value.includes('.Title');

  if (node.type === 'html') {
    return isOpeningTag(node);
  }
  if (node.type === 'mdxJsxFlowElement' && 'name' in node && typeof node.name === 'string') {
    return node.name.includes(componentName) && !node.name.includes('.Title');
  }
  if (node.type === 'paragraph') {
    const { children } = node;
    const first = children[0];
    const last = children[children.length - 1];
    if (children.length === 1 && first.type === 'html') {
      return isOpeningTag(first);
    }
    if (children.length >= 2 && first.type === 'html' && last.type === 'html') {
      return isOpeningTag(first) && last.value.includes(`</${componentName}`);
    }
    return children.some((child) => child.type === 'html' && isOpeningTag(child));
  }
  return false;
}

/**
 * Whether a paragraph holds a meta link, such as `[See Demo](./demos/basic/)`.
 */
function isMetaLinkParagraph(paragraph: Paragraph): boolean {
  return paragraph.children.some(
    (child) =>
      child.type === 'link' &&
      child.children.some(
        (linkChild) => linkChild.type === 'text' && META_LINK_TEXTS.includes(linkChild.value),
      ),
  );
}

/**
 * Finds the nodes `transformMarkdownMetaLinks` removes from a document's top-level children:
 * each meta link paragraph (`[See Demo]`, `[See Setup]`, `[See Types]`) that follows a demo or
 * types component, consecutive ones included, with the thematic break (`---`) after each.
 * The children are not changed.
 */
export function findMetaLinkNodes(children: RootContent[]): Set<RootContent> {
  const removed = new Set<RootContent>();
  const remaining = [...children];

  for (let i = 0; i < remaining.length - 1; i += 1) {
    const current = remaining[i];
    const next = remaining[i + 1];
    const separator = remaining[i + 2]; // May not exist

    const isDemoOrTypes = rendersComponent(current, 'Demo') || rendersComponent(current, 'Types');
    if (!isDemoOrTypes || next.type !== 'paragraph') {
      continue;
    }

    const hasThematicBreak = separator?.type === 'thematicBreak';
    let removedNodes: RootContent[] = [];
    if (isMetaLinkParagraph(next)) {
      // The meta link paragraph, and the thematic break after it
      removedNodes = remaining.splice(i + 1, hasThematicBreak ? 2 : 1);
    } else if (hasThematicBreak) {
      // No meta link, but a thematic break after the paragraph
      removedNodes = remaining.splice(i + 2, 1);
    }

    if (removedNodes.length > 0) {
      removedNodes.forEach((node) => removed.add(node));
      // Check the same component again against the node that is now next to it
      i -= 1;
    }
  }

  return removed;
}

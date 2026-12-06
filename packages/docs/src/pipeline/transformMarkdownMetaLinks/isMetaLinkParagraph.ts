import type { Html, Nodes, Paragraph } from 'mdast';

const META_LINK_TEXTS = ['See Demo', 'See Setup', 'See Types'];

/**
 * Whether a node renders a component whose name contains `componentName`, written as JSX
 * (`<DemoButton />`) or as HTML, other than its `.Title` part.
 */
function rendersComponent(node: Nodes | undefined, componentName: 'Demo' | 'Types'): boolean {
  const isOpeningTag = (html: Html) =>
    html.value.includes(`<${componentName}`) && !html.value.includes('.Title');

  if (!node) {
    return false;
  }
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
 * Whether a node renders a demo or a types table, the components a meta link may follow.
 */
export function isDemoOrTypesNode(node: Nodes | undefined): boolean {
  return rendersComponent(node, 'Demo') || rendersComponent(node, 'Types');
}

/**
 * Whether a paragraph holds a meta link: the fallback link written after a demo or a types
 * table, such as `[See Demo](./demos/basic/)`. `transformMarkdownMetaLinks` removes such a
 * paragraph when it directly follows a node for which `isDemoOrTypesNode` is true.
 */
export function isMetaLinkParagraph(paragraph: Paragraph): boolean {
  return paragraph.children.some(
    (child) =>
      child.type === 'link' &&
      child.children.some(
        (linkChild) => linkChild.type === 'text' && META_LINK_TEXTS.includes(linkChild.value),
      ),
  );
}

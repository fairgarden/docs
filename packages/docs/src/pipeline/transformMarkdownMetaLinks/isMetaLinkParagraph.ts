import type { Paragraph } from 'mdast';

const META_LINK_TEXTS = ['See Demo', 'See Setup', 'See Types'];

/**
 * Whether a paragraph holds a meta link: the fallback link written after a demo or a types
 * table, such as `[See Demo](./demos/basic/)`. `transformMarkdownMetaLinks` removes these
 * paragraphs from the page, so they are never part of its content.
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

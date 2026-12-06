import type { Plugin } from 'unified';
import type { Parent } from 'mdast';
import { findMetaLinkNodes } from './findMetaLinkNodes';

/**
 * Remark plugin that cleans up meta link patterns in markdown.
 *
 * Looks for patterns where a Demo/Types component is followed by a meta link
 * (e.g., "[See Demo]", "[See Setup]", "[See Types]") and optionally a horizontal
 * rule (---). When found, removes the link and any following horizontal rule.
 *
 * This is useful for markdown that will be converted to HTML where the link
 * and separator are distracting on the page.
 *
 * Pattern it matches:
 * ```
 * <DemoSomething />
 *
 * [See Demo](./demos/base/)
 *
 * ---  (optional)
 * ```
 *
 * Gets transformed to:
 * ```
 * <DemoSomething />
 * ```
 *
 * Also matches:
 * ```
 * <TypesSomething />
 *
 * [See Types](./types.md#something)
 *
 * ---  (optional)
 * ```
 */
export const transformMarkdownMetaLinks: Plugin = () => {
  return (tree) => {
    const parent = tree as Parent;
    const removed = findMetaLinkNodes(parent.children);
    if (removed.size > 0) {
      parent.children = parent.children.filter((child) => !removed.has(child));
    }
  };
};

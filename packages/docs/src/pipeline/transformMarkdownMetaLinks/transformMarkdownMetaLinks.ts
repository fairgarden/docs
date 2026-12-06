import type { Plugin } from 'unified';
import type { Parent } from 'mdast';
import { isDemoOrTypesNode, isMetaLinkParagraph } from './isMetaLinkParagraph';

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
    const children = parent.children;

    for (let i = 0; i < children.length - 1; i += 1) {
      const current = children[i];
      const next = children[i + 1];
      const separator = children[i + 2]; // May not exist

      const hasDemo = isDemoOrTypesNode(current);

      if (!hasDemo) {
        continue;
      }

      let removedSomething = false;

      // Check if next node is a paragraph containing a meta link (See Demo, See Setup, See Types)
      if (next?.type === 'paragraph') {
        const hasMetaLink = isMetaLinkParagraph(next);

        // Check if there's also a thematic break (---) after the paragraph
        const hasThematicBreak = separator?.type === 'thematicBreak';

        if (hasMetaLink) {
          // Remove the meta link paragraph and any following thematic break
          if (hasThematicBreak) {
            // Remove both the meta link paragraph and the thematic break
            children.splice(i + 1, 2);
            removedSomething = true;
          } else {
            // Remove only the meta link paragraph
            children.splice(i + 1, 1);
            removedSomething = true;
          }
        } else if (hasThematicBreak) {
          // No meta link, but there's a thematic break after the paragraph - remove just the HR
          children.splice(i + 2, 1);
          removedSomething = true;
        }
      }

      // If we removed something, adjust the loop index to prevent skipping
      if (removedSomething) {
        i -= 1;
      }
    }
  };
};

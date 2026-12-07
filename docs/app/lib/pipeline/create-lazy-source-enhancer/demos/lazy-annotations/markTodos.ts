import type { HastRoot, SourceEnhancer } from '@fairgarden/docs/CodeHighlighter/types';

type HastNode = HastRoot['children'][number];

/** The text of a node and of everything inside it. */
function getText(node: HastNode): string {
  if (node.type === 'text') {
    return node.value;
  }
  if (node.type === 'element') {
    return node.children.map(getText).join('');
  }
  return '';
}

/** Marks every line whose text contains `TODO` with `data-todo`. */
function markTodoLines(nodes: HastNode[]): void {
  for (const node of nodes) {
    if (node.type !== 'element') {
      continue;
    }
    if (node.properties.className === 'line') {
      if (getText(node).includes('TODO')) {
        node.properties.dataTodo = true;
      }
    } else {
      markTodoLines(node.children);
    }
  }
}

/**
 * Marks the lines that contain `TODO`. It never returns a promise and gives the same
 * output on the server and in the browser, so it is `sync`.
 */
export const markTodos: SourceEnhancer = {
  name: 'markTodos',
  sync: true,
  enhance: (root) => {
    markTodoLines(root.children);
    return root;
  },
};

import 'server-only';

import * as React from 'react';
import { CodeHighlighter } from '@fairgarden/docs/CodeHighlighter';
import { createParseSource } from '@fairgarden/docs/pipeline/parseSource';
import { TodoCodeContent } from './TodoCodeContent';

const sourceParser = createParseSource();

const source = `export function saveDraft(draft) {
  // TODO: debounce saves while the user types
  localStorage.setItem('draft', JSON.stringify(draft));
}

export function loadDraft() {
  // TODO: migrate drafts saved by older versions
  return JSON.parse(localStorage.getItem('draft') ?? 'null');
}`;

export function LazyAnnotations() {
  return (
    // @focus-start @padding 2
    <CodeHighlighter fileName="drafts.js" Content={TodoCodeContent} sourceParser={sourceParser}>
      {source}
    </CodeHighlighter>
    // @focus-end
  );
}

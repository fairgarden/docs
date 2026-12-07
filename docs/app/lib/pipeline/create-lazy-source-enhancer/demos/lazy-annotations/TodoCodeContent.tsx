'use client';

import * as React from 'react';
import type { ContentProps } from '@fairgarden/docs/CodeHighlighter/types';
import { useCode } from '@fairgarden/docs/useCode';
import { CodeSource } from '../../../../components/code-highlighter/demos/CodeSource';
import { markTodosLazy } from './markTodosLazy';
import styles from './TodoCodeContent.module.css';

// At module level, so every block shares one load and the array keeps its identity.
const sourceEnhancers = [markTodosLazy];

export function TodoCodeContent(props: ContentProps<object>) {
  // @focus-start @padding 1
  const code = useCode(props, { sourceEnhancers });

  return <CodeSource className={styles.code}>{code.selectedFile}</CodeSource>;
  // @focus-end
}

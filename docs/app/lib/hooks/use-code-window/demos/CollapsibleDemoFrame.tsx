'use client';

import * as React from 'react';
import type { ContentFrameProps } from '@fairgarden/docs/CodeHighlighter/types';
import { useContentFrame } from '@fairgarden/docs/CodeHighlighter';
import { DemoError } from '@/components/DemoError';
import styles from './CollapsibleDemoContent.module.css';

/**
 * The frame of a collapsible demo: the live demo on top, and below it the code, which
 * is {@link CollapsibleDemoContentLoading} until {@link CollapsibleDemoContent} replaces
 * it. The demo is rendered here, once, so it hydrates with the page and keeps its state
 * through that swap.
 */
export function CollapsibleDemoFrame(props: ContentFrameProps<object>) {
  // @focus-start @padding 1
  // The error of a live demo that failed to render, shown over the last good render.
  const { error } = useContentFrame();

  return (
    <div className={styles.container}>
      <div className={`${styles.demoSection} demo-component`}>
        <DemoError error={error} />
        {props.component}
      </div>
      {props.children}
    </div>
  );
  // @focus-end
}

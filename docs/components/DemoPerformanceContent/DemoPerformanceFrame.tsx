'use client';

import * as React from 'react';
import type { ContentFrameProps } from '@fairgarden/docs/CodeHighlighter/types';
import { useContentFrame } from '@fairgarden/docs/CodeHighlighter';
import { useScrollAnchor } from '@fairgarden/docs/useScrollAnchor';
import { DemoError } from '@/components/DemoError';
import { DemoVariantBar } from '../../app/lib/components/code-highlighter/demos/DemoVariantBar';
import styles from '../../app/lib/components/code-highlighter/demos/DemoContent.module.css';
import { BenchViewer } from '../BenchViewer';

const variantNames: Record<string, string | undefined> = {
  CssModules: 'CSS Modules',
};

/**
 * The frame of a performance demo: the variant selector and the benchmark on top, and
 * the code below. The benchmark runs the demo in a frame of its own, so this renders the
 * `BenchViewer` in place of the demo's `component`.
 */
export function DemoPerformanceFrame(props: ContentFrameProps<object>) {
  const { variants, selectedVariant, selectVariant, error } = useContentFrame();

  // Scroll-anchor session for variant swaps. Keeps the variant selector
  // pinned while the side-by-side demo/code panels reflow.
  const { containerRef, anchorScroll } = useScrollAnchor<HTMLDivElement>();

  const changeVariant = React.useCallback(
    (variant: string | null, anchorEl: HTMLElement | null) => {
      if (anchorEl) {
        anchorScroll(anchorEl, 700);
      }
      selectVariant?.(variant);
    },
    [selectVariant, anchorScroll],
  );

  const variantItems = React.useMemo(
    () => variants.map((variant) => ({ value: variant, label: variantNames[variant] || variant })),
    [variants],
  );

  return (
    <div ref={containerRef} className={styles.container}>
      <div className={styles.demoSection}>
        <DemoVariantBar
          variants={variantItems}
          selectedVariant={selectedVariant}
          onVariantChange={changeVariant}
          disabled={!selectVariant}
        />
        <div className={`${styles.demoSurface} demo-component`}>
          <DemoError error={error} />
          <BenchViewer url={props.url} name={props.name} />
        </div>
      </div>
      {props.children}
    </div>
  );
}

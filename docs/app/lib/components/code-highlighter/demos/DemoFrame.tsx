'use client';

import * as React from 'react';
import type { ContentFrameProps } from '@fairgarden/docs/CodeHighlighter/types';
import { useContentFrame } from '@fairgarden/docs/CodeHighlighter';
import { useScrollAnchor } from '@fairgarden/docs/useScrollAnchor';
import { DemoError } from '@/components/DemoError';
import { DemoVariantBar } from './DemoVariantBar';
import styles from './DemoContent.module.css';

const variantNames: Record<string, string | undefined> = {
  CssModules: 'CSS Modules',
};

/**
 * The frame of a demo: the variant selector and the live demo on top, and the code
 * below, which is the loading state until the content replaces it. The demo is rendered
 * here, so it hydrates with the page and keeps its state through that swap.
 */
export function DemoFrame(props: ContentFrameProps<object>) {
  // @focus-start
  // The variants and the selection are the content's: the frame offers them beside the
  // demo, and can't change the variant until the content has loaded.
  const { variants, selectedVariant, selectVariant, loading, error } = useContentFrame();

  // Scroll-anchor session for variant swaps. Keeps the variant selector
  // pinned while the side-by-side demo/code panels reflow.
  const { containerRef, anchorScroll } = useScrollAnchor<HTMLDivElement>();

  const changeVariant = React.useCallback(
    (variant: string | null, anchorEl: HTMLElement | null) => {
      if (anchorEl) {
        anchorScroll(anchorEl, 700);
      }
      selectVariant(variant);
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
          disabled={loading}
        />
        <div className={`${styles.demoSurface} demo-component`}>
          <DemoError error={error} />
          {props.component}
        </div>
      </div>
      {props.children}
    </div>
  );
  // @focus-end
}

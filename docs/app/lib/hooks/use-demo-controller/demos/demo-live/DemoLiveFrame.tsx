'use client';

import * as React from 'react';
import type { ContentFrameProps } from '@fairgarden/docs/CodeHighlighter/types';
import { useContentFrame } from '@fairgarden/docs/CodeHighlighter';
import { useScrollAnchor } from '@fairgarden/docs/useScrollAnchor';
import { DemoError } from '@/components/DemoError';
import { DemoVariantBar } from '../../../../components/code-highlighter/demos/DemoVariantBar';
import styles from './DemoLiveContent.module.css';

const variantNames: Record<string, string | undefined> = {
  CssModules: 'CSS Modules',
};

/**
 * The frame of a live demo: the variant selector and the running demo on top, and the
 * editable code below. The demo is rendered here, so editing the code, or the content
 * replacing its loading state, leaves the demo's own state alone.
 */
export function DemoLiveFrame(props: ContentFrameProps<object>) {
  // @focus-start @padding 1
  // `component` is the live preview once the controller has built one, and `error` is
  // what that preview last threw: the frame shows it over the last good render.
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
          {props.component}
        </div>
      </div>
      {props.children}
    </div>
  );
  // @focus-end
}

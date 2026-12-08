'use client';

import * as React from 'react';
import type { ContentProps } from '@fairgarden/docs/CodeHighlighter/types';
import { useDemo } from '@fairgarden/docs/useDemo';
import { useScrollAnchor } from '@fairgarden/docs/useScrollAnchor';
import { Tabs } from '@/components/Tabs';
import { CodeActionsMenu } from '../../../../components/code-highlighter/demos/CodeActionsMenu';
import {
  CodeBlockHeader,
  CodeBlockHeaderLabel,
} from '../../../../components/code-highlighter/demos/CodeBlockHeader';
import { CodeSource } from '../../../../components/code-highlighter/demos/CodeSource';
import styles from './DemoLiveContent.module.css';

export function DemoLiveContent(props: ContentProps<object>) {
  // @focus-start @padding 1
  const demo = useDemo(props, {
    preClassName: styles.codeBlock,
    transformDelay: 350,
    variantSwapDelay: 350,
  });

  const hasJsTransform = demo.availableTransforms.includes('js');
  const isJsSelected = demo.selectedTransform === 'js';

  // Scroll-anchor session for the JS/TS transform swap. Keeps the toggle
  // (or the action-menu trigger that fronts it) pinned under the user's
  // pointer while the code height changes during the swap.
  const { containerRef: transformAnchorRef, anchorScroll: anchorTransformScroll } =
    useScrollAnchor<HTMLDivElement>();

  const toggleJs = React.useCallback(
    (enabled: boolean, anchorEl: HTMLElement | null) => {
      if (anchorEl) {
        anchorTransformScroll(anchorEl, 700);
      }
      demo.selectTransform(enabled ? 'js' : null);
    },
    [demo, anchorTransformScroll],
  );

  const tabs = React.useMemo(
    () => demo.files.map(({ name, slug }) => ({ id: name, name, slug })),
    [demo.files],
  );
  const hasTabs = tabs.length > 1;

  return (
    <React.Fragment>
      {demo.allFilesSlugs.map(({ slug }) => (
        <span key={slug} id={slug} className={styles.fileRefs} />
      ))}
      <div ref={transformAnchorRef} className={styles.codeSection}>
        <CodeBlockHeader
          pending={demo.pendingTransform}
          menu={
            <CodeActionsMenu
              inline={!hasTabs}
              onCopy={demo.copy}
              onCopyMarkdown={hasTabs ? demo.copyMarkdown : undefined}
              fileUrl={demo.selectedFileUrl}
              fileName={demo.selectedFileName}
              fileSlug={demo.selectedFileSlug}
              onReset={demo.reset}
              jsTransform={
                hasJsTransform ? { enabled: isJsSelected, onToggle: toggleJs } : undefined
              }
            />
          }
        >
          {hasTabs ? (
            <Tabs
              tabs={tabs}
              selectedTabId={demo.selectedFileName}
              onTabSelect={demo.selectFileName}
            />
          ) : (
            <CodeBlockHeaderLabel>{demo.selectedFileName}</CodeBlockHeaderLabel>
          )}
        </CodeBlockHeader>
        <CodeSource className={styles.code}>{demo.selectedFile}</CodeSource>
      </div>
    </React.Fragment>
  );
  // @focus-end
}

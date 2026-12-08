'use client';

import * as React from 'react';
import type { ContentLoadingProps } from '@fairgarden/docs/CodeHighlighter/types';
import { useCodeFallback } from '@fairgarden/docs/CodeHighlighter';
import { hastToJsx } from '@fairgarden/docs/pipeline/hastUtils';
import { generateFileSlug } from '@fairgarden/docs/pipeline/loaderUtils';
import { Tabs } from '@/components/Tabs';
import { CodeActionsMenu } from '../../app/lib/components/code-highlighter/demos/CodeActionsMenu';
import {
  CodeBlockHeader,
  CodeBlockHeaderLabel,
} from '../../app/lib/components/code-highlighter/demos/CodeBlockHeader';
import { CodeSource } from '../../app/lib/components/code-highlighter/demos/CodeSource';
import styles from '../../app/lib/components/code-highlighter/demos/DemoContent.module.css';

export function DemoPerformanceContentLoading(props: ContentLoadingProps<object>) {
  const { source } = useCodeFallback(props);
  const mainSlug = props.slug ?? '';
  const tabs = React.useMemo(
    () =>
      props.fileNames?.map((name) => ({
        id: name || '',
        name: name || '',
        slug: generateFileSlug(mainSlug, name || '', 'Default'),
      })),
    [props.fileNames, mainSlug],
  );

  const onTabSelect = React.useCallback(() => {
    // No-op
  }, []);

  const firstFileName = props.fileNames?.[0];
  const showTabs = !!tabs && tabs.length > 1;

  return (
    <React.Fragment>
      {(props.fileNames || []).map((name) => {
        const slug = generateFileSlug(mainSlug, name, 'Default');
        return <span key={slug} id={slug} className={styles.fileRefs} />;
      })}
      <div className={styles.codeSection}>
        <CodeBlockHeader menu={<CodeActionsMenu loading inline={!showTabs} />}>
          {showTabs && (
            <Tabs tabs={tabs} selectedTabId={firstFileName} onTabSelect={onTabSelect} disabled />
          )}
          {!showTabs && firstFileName && (
            <CodeBlockHeaderLabel>{firstFileName}</CodeBlockHeaderLabel>
          )}
        </CodeBlockHeader>
        <CodeSource className={styles.code}>
          <pre className={styles.codeBlock}>
            {/* `data-filename` lets `transformHtmlCodeBlock` / crawlers read the
                  file name; the source is the code element's text content. */}
            <code data-filename={firstFileName}>{source ? hastToJsx(source) : null}</code>
          </pre>
        </CodeSource>
      </div>
    </React.Fragment>
  );
}

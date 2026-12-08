import 'server-only';

import {
  createDemoFactory,
  createDemoWithVariantsFactory,
} from '@fairgarden/docs/abstractCreateDemo';

import { CollapsibleDemoContent as DemoContent } from '../../app/lib/hooks/use-code-window/demos/CollapsibleDemoContent';
import { CollapsibleDemoFrame as DemoContentFrame } from '../../app/lib/hooks/use-code-window/demos/CollapsibleDemoFrame';
import { DemoTitle } from '../../app/lib/components/code-highlighter/demos/DemoTitle';
import { DemoDataCodeProvider } from '../../demo-data/code-provider';

const demoGlobalData = [DemoDataCodeProvider];

/**
 * Creates a demo component for displaying code examples with syntax highlighting.
 * @param url Depends on `import.meta.url` to determine the source file location.
 * @param component The component to be rendered in the demo.
 * @param meta Additional meta for the demo.
 */
export const createDemoWithProvider = createDemoFactory({
  DemoContent,
  DemoContentFrame,
  DemoTitle,
  demoGlobalData,
});

/**
 * Creates a demo component for displaying code examples with syntax highlighting.
 * A variant is a different implementation style of the same component.
 * @param url Depends on `import.meta.url` to determine the source file location.
 * @param variants The variants of the component to be rendered in the demo.
 * @param meta Additional meta for the demo.
 */
export const createDemoWithProviderWithVariants = createDemoWithVariantsFactory({
  DemoContent,
  DemoContentFrame,
  DemoTitle,
  demoGlobalData,
});

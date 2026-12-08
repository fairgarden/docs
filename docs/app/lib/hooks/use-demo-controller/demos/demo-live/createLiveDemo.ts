import 'server-only';

import {
  createDemoFactory,
  createDemoWithVariantsFactory,
} from '@fairgarden/docs/abstractCreateDemo';

import { DemoLiveContent as DemoContent } from './DemoLiveContent';
import { DemoLiveFrame as DemoContentFrame } from './DemoLiveFrame';

const projectDir = process.env.SOURCE_CODE_ROOT_DIR;
const projectUrl = process.env.SOURCE_CODE_ROOT_URL;

/**
 * Creates a demo component for displaying code examples with syntax highlighting.
 * @param url Depends on `import.meta.url` to determine the source file location.
 * @param component The component to be rendered in the demo.
 * @param meta Additional meta for the demo.
 */
export const createLiveDemo = createDemoFactory({
  DemoContent,
  DemoContentFrame,
  controlled: true,
  projectDir,
  projectUrl,
});

/**
 * Creates a demo component for displaying code examples with syntax highlighting.
 * A variant is a different implementation style of the same component.
 * @param url Depends on `import.meta.url` to determine the source file location.
 * @param variants The variants of the component to be rendered in the demo.
 * @param meta Additional meta for the demo.
 */
export const createLiveDemoWithVariants = createDemoWithVariantsFactory({
  DemoContent,
  DemoContentFrame,
  controlled: true,
  projectDir,
  projectUrl,
});

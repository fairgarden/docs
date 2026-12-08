import 'server-only';

import {
  createDemoFactory,
  createDemoWithVariantsFactory,
} from '@fairgarden/docs/abstractCreateDemo';

import { CollapsibleDemoContentLazy as DemoContent } from '../CollapsibleDemoContentLazy';
import { CollapsibleDemoContentLoading as DemoContentLoading } from '../CollapsibleDemoContentLoading';
import { CollapsibleDemoFrame as DemoContentFrame } from '../CollapsibleDemoFrame';
import { DemoTitle } from '../../../../components/code-highlighter/demos/DemoTitle';

const projectDir = process.env.SOURCE_CODE_ROOT_DIR;
const projectUrl = process.env.SOURCE_CODE_ROOT_URL;

export const createDemo = createDemoFactory({
  DemoContentLoading,
  DemoContent,
  DemoContentFrame,
  DemoTitle,
  projectDir,
  projectUrl,
});

export const createDemoWithVariants = createDemoWithVariantsFactory({
  DemoContentLoading,
  DemoContent,
  DemoContentFrame,
  DemoTitle,
  projectDir,
  projectUrl,
});

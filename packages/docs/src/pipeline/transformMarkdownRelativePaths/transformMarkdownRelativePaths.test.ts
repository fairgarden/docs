import { describe, expect, it } from 'vitest';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkStringify from 'remark-stringify';
import { transformMarkdownRelativePaths } from './transformMarkdownRelativePaths';

async function transform(markdown: string, path: string): Promise<string> {
  const result = await unified()
    .use(remarkParse)
    .use(transformMarkdownRelativePaths)
    .use(remarkStringify)
    .process({ path, value: markdown });
  return String(result);
}

describe('transformMarkdownRelativePaths', () => {
  it('converts a relative page link into a route', async () => {
    const result = await transform(
      '[Button](./button/page.mdx)',
      '/project/app/components/page.mdx',
    );

    expect(result).toBe('[Button](/components/button)\n');
  });

  it('serves an image linked into the public directory from the site root', async () => {
    const result = await transform(
      '![Button](../../public/components/button.png)',
      '/project/app/components/page.mdx',
    );

    expect(result).toBe('![Button](/components/button.png)\n');
  });

  it('leaves other image URLs unchanged', async () => {
    const result = await transform(
      '![Local](./button.png) ![Root](/button.png) ![Remote](https://example.com/button.png)',
      '/project/app/components/page.mdx',
    );

    expect(result).toBe(
      '![Local](./button.png) ![Root](/button.png) ![Remote](https://example.com/button.png)\n',
    );
  });
});

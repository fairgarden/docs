/**
 * @vitest-environment jsdom
 */
import { describe, it, expect } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { Sitemap, SitemapPage } from '../createSitemap/types';
import { useSearch } from './useSearch';

/** A page with prose only: no types, parts or exports, as on a site that documents no API. */
const prosePage: SitemapPage = {
  title: 'Getting started',
  slug: 'getting-started',
  path: './getting-started/page.mdx',
  description: 'Install the package and write a first page.',
  sections: { install: { title: 'Install' } },
};

const apiPage: SitemapPage = {
  title: 'Button',
  slug: 'button',
  path: './button/page.mdx',
  description: 'A button.',
  types: ['ButtonProps'],
  exports: { Button: { props: ['disabled'] } },
};

function siteOf(...pages: SitemapPage[]) {
  const sitemap: Sitemap = {
    schema: {},
    data: { overview: { title: 'Overview', prefix: '/overview/', pages } },
  };
  return async () => ({ sitemap });
}

/** The hook over a site's pages, once its index is built. */
async function openSearch(sitemap: ReturnType<typeof siteOf>) {
  const { result } = renderHook(() => useSearch({ sitemap }));
  await waitFor(() => expect(result.current.isReady).toBe(true));
  return {
    /** Searches, and gives what the hook then holds. */
    async find(term: string) {
      await act(() => result.current.search(term));
      const { count, results } = result.current.results;
      return { count, items: results.flatMap((group) => group.items) };
    },
  };
}

describe('useSearch', () => {
  it('searches a site whose pages leave fields of the schema empty', async () => {
    const site = await openSearch(siteOf(prosePage));

    const { items } = await site.find('install');
    expect(items.map((item) => item.title)).toContain('Getting started');
    expect((await site.find('zzqxvj')).count).toBe(0);
  });

  it('finds a page by the types it documents', async () => {
    const site = await openSearch(siteOf(prosePage, apiPage));

    const { items } = await site.find('ButtonProps');
    expect(items[0].title).toBe('Button');
  });

  it('never finds the blank document that fills in the schema', async () => {
    const site = await openSearch(siteOf(prosePage, apiPage));

    const found = [
      ...(await site.find('b')).items,
      ...(await site.find('getting')).items,
      ...(await site.find('install')).items,
    ];
    expect(found.length).toBeGreaterThan(0);
    expect(found.filter((item) => item.path === '')).toEqual([]);
  });
});

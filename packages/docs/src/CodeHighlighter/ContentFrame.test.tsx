/**
 * How a `ContentFrame` is wired: around the chunk, so every path the highlighter takes
 * has the preview outside what it swaps, and required wherever there is a preview. What
 * a reader sees is in `ContentFrame.user.spec.tsx`.
 */
import * as React from 'react';
import { describe, it, expect } from 'vitest';
import { CodeHighlighter } from './CodeHighlighter';
import { CodeHighlighterChunk } from './CodeHighlighterChunk';
import type { CodeHighlighterChunkUserProps } from './CodeHighlighterChunk';
import { ContentFramePreview, ContentFrameProvider } from './ContentFrameProvider';
import type { ContentFrameProviderProps } from './ContentFrameProvider';
import { createClientProps } from './createClientProps';
import type { Code, ContentFrameProps, ContentLoadingProps, ContentProps } from './types';

function Content(_props: ContentProps<{ tone?: string }>) {
  return null;
}

function ContentLoading(_props: ContentLoadingProps<{ tone?: string }>) {
  return null;
}

function ContentFrame(_props: ContentFrameProps<{ tone?: string }>) {
  return null;
}

const code: Code = { Herbs: { fileName: 'Herbs.tsx', source: 'export {};' } };
const herbs = <i>herbs</i>;

/** The element as one with the given props, or a failed test. */
function toElement<P>(node: React.ReactNode) {
  if (!React.isValidElement<P>(node)) {
    throw new Error('Expected an element');
  }
  return node;
}

describe('CodeHighlighter with a ContentFrame', () => {
  it('renders the frame around the chunk, with the preview and the identity props', () => {
    const provider = toElement<ContentFrameProviderProps>(
      CodeHighlighter({
        code,
        components: { Herbs: herbs },
        Content,
        ContentLoading,
        ContentFrame,
        name: 'Herb garden',
        slug: 'herb-garden',
        url: 'file:///garden/Herbs.tsx',
        urlPrefix: { from: 'file:///garden/', to: 'https://example.com/garden/' },
        contentProps: { tone: 'green' },
      }),
    );
    expect(provider.type).toBe(ContentFrameProvider);
    expect(provider.props.components).toEqual({ Herbs: herbs });
    expect(provider.props.variants).toEqual(['Herbs']);
    expect(provider.props.initialVariant).toBe('Herbs');

    const frame = toElement<ContentFrameProps<{ tone?: string }>>(provider.props.children);
    expect(frame.type).toBe(ContentFrame);
    expect(frame.props.name).toBe('Herb garden');
    expect(frame.props.slug).toBe('herb-garden');
    expect(frame.props.url).toBe('https://example.com/garden/Herbs.tsx');
    expect(frame.props.tone).toBe('green');
    expect(toElement(frame.props.component).type).toBe(ContentFramePreview);
    expect(toElement(frame.props.children).type).toBe(CodeHighlighterChunk);
  });

  it('keeps the preview from the loading state, also when the code streams in', () => {
    const provider = toElement<ContentFrameProviderProps>(
      CodeHighlighter({
        code,
        components: { Herbs: herbs },
        Content,
        ContentLoading,
        ContentFrame,
        highlightAfter: 'stream',
      }),
    );
    const frame = toElement<ContentFrameProps<object>>(provider.props.children);
    const chunk = toElement<{ userProps: CodeHighlighterChunkUserProps }>(frame.props.children);
    expect(chunk.props.userProps.framed).toBe(true);
    expect('ContentFrame' in chunk.props.userProps).toBe(false);

    // The streamed fallback is inside the frame, and has the code alone.
    const fallback = toElement<ContentLoadingProps<object>>(chunk.props.userProps.fallback);
    expect(fallback.type).toBe(ContentLoading);
    expect('component' in fallback.props).toBe(false);
    expect('components' in fallback.props).toBe(false);
  });

  it('refuses components that no frame would render', () => {
    expect(() =>
      // @ts-expect-error `components` come with a `ContentFrame`.
      CodeHighlighter({ code, components: { Herbs: herbs }, Content, ContentLoading }),
    ).toThrow(/Missing ContentFrame component/);
  });

  it('renders code alone without a frame, or within one', () => {
    const chunk = toElement<{ userProps: CodeHighlighterChunkUserProps }>(
      CodeHighlighter({ code, Content }),
    );
    expect(chunk.type).toBe(CodeHighlighterChunk);
    expect(chunk.props.userProps.framed).toBe(false);

    const provider = toElement<ContentFrameProviderProps>(
      CodeHighlighter({ code, Content, ContentFrame }),
    );
    expect(provider.type).toBe(ContentFrameProvider);
    expect(provider.props.components).toBeUndefined();
  });
});

describe('createClientProps', () => {
  it('gives the client the names of the components, and the content the code alone', () => {
    const clientProps = createClientProps({
      Content,
      code,
      components: { Herbs: herbs, Shrubs: herbs },
      framed: true,
    });
    expect(clientProps.framed).toBe(true);
    expect(clientProps.variants).toEqual(['Herbs', 'Shrubs']);
    expect('components' in clientProps).toBe(false);
    expect('components' in toElement<ContentProps<object>>(clientProps.children).props).toBe(false);
  });

  it('keeps the variants it is given over the names of the components', () => {
    const clientProps = createClientProps({
      Content,
      code,
      components: { Herbs: herbs, Shrubs: herbs },
      variants: ['Shrubs'],
    });
    expect(clientProps.variants).toEqual(['Shrubs']);
  });
});

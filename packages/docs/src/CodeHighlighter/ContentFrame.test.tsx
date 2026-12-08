/**
 * How a `ContentFrame` is wired: around the chunk, so every path the highlighter takes
 * has the preview outside what it swaps, and with the preview kept from the loading
 * state and the content. What a reader sees is in `ContentFrame.user.spec.tsx`.
 */
import * as React from 'react';
import { describe, it, expect } from 'vitest';
import { CodeHighlighter } from './CodeHighlighter';
import { CodeHighlighterChunk } from './CodeHighlighterChunk';
import type { CodeHighlighterChunkUserProps } from './CodeHighlighterChunk';
import { ContentFramePreview, ContentFrameProvider } from './ContentFrameProvider';
import type { ContentFrameProviderProps } from './ContentFrameProvider';
import { createClientProps } from './createClientProps';
import type {
  Code,
  CodeHighlighterProps,
  ContentFrameProps,
  ContentLoadingProps,
  ContentProps,
} from './types';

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

/** The highlighter as the server renders it, for code that streams in. */
function renderHighlighter(props: Partial<CodeHighlighterProps<{ tone?: string }>>) {
  return CodeHighlighter({
    code,
    components: { Herbs: herbs },
    Content,
    ContentLoading,
    highlightAfter: 'stream',
    ...props,
  });
}

/** The chunk's loading fallback: the `ContentLoading` element. */
function getFallback(chunk: React.ReactElement<{ userProps: CodeHighlighterChunkUserProps }>) {
  return toElement<ContentLoadingProps<object>>(chunk.props.userProps.fallback);
}

describe('CodeHighlighter with a ContentFrame', () => {
  it('renders the frame around the chunk, with the preview and the identity props', () => {
    const provider = toElement<ContentFrameProviderProps>(
      renderHighlighter({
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

  it('gives the loading state no component, in or out of a stream', () => {
    const provider = toElement<ContentFrameProviderProps>(renderHighlighter({ ContentFrame }));
    const frame = toElement<ContentFrameProps<object>>(provider.props.children);
    const chunk = toElement<{ userProps: CodeHighlighterChunkUserProps }>(frame.props.children);
    expect(chunk.props.userProps.framed).toBe(true);
    expect(getFallback(chunk).props.component).toBeUndefined();
    expect('ContentFrame' in chunk.props.userProps).toBe(false);
  });

  it('gives the loading state the component when there is no frame', () => {
    const chunk = toElement<{ userProps: CodeHighlighterChunkUserProps }>(renderHighlighter({}));
    expect(chunk.type).toBe(CodeHighlighterChunk);
    expect(chunk.props.userProps.framed).toBe(false);
    expect(getFallback(chunk).props.component).toBe(herbs);
  });
});

describe('createClientProps with a ContentFrame', () => {
  it.each([
    ['none in a frame', true, undefined],
    ['the components without one', false, { Herbs: herbs }],
  ])('gives the content %s', (_, framed, components) => {
    const clientProps = createClientProps({
      Content,
      code,
      components: { Herbs: herbs },
      framed,
    });
    expect(clientProps.framed).toBe(framed);
    expect(toElement<ContentProps<object>>(clientProps.children).props.components).toEqual(
      components,
    );
    // The highlighter itself still knows the variants the components name.
    expect(clientProps.components).toEqual({ Herbs: herbs });
  });
});

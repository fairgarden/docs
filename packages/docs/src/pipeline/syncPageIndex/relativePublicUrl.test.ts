import { describe, expect, it } from 'vitest';
import { fromRelativePublicUrl, toRelativePublicUrl } from './relativePublicUrl';

describe('toRelativePublicUrl', () => {
  it('links a site-root URL through the public directory', () => {
    expect(toRelativePublicUrl('/lib/button.png', '../../public')).toBe(
      '../../public/lib/button.png',
    );
  });

  it('accepts a public path with Windows separators or a trailing slash', () => {
    expect(toRelativePublicUrl('/lib/button.png', '..\\..\\public')).toBe(
      '../../public/lib/button.png',
    );
    expect(toRelativePublicUrl('/lib/button.png', '../../public/')).toBe(
      '../../public/lib/button.png',
    );
  });

  it('leaves the URL unchanged without a public path', () => {
    expect(toRelativePublicUrl('/lib/button.png', undefined)).toBe('/lib/button.png');
  });

  it('leaves external, protocol-relative and relative URLs unchanged', () => {
    expect(toRelativePublicUrl('https://example.com/button.png', '../public')).toBe(
      'https://example.com/button.png',
    );
    expect(toRelativePublicUrl('//cdn.example.com/button.png', '../public')).toBe(
      '//cdn.example.com/button.png',
    );
    expect(toRelativePublicUrl('./button.png', '../public')).toBe('./button.png');
  });
});

describe('fromRelativePublicUrl', () => {
  it('turns a URL that climbs into the public directory into a site-root URL', () => {
    expect(fromRelativePublicUrl('../../public/lib/button.png')).toBe('/lib/button.png');
  });

  it('leaves other URLs unchanged', () => {
    expect(fromRelativePublicUrl('/lib/button.png')).toBe('/lib/button.png');
    expect(fromRelativePublicUrl('public/button.png')).toBe('public/button.png');
    expect(fromRelativePublicUrl('../assets/public/button.png')).toBe(
      '../assets/public/button.png',
    );
    expect(fromRelativePublicUrl('https://example.com/public/button.png')).toBe(
      'https://example.com/public/button.png',
    );
  });
});

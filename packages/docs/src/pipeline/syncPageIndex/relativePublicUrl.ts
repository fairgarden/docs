const PUBLIC_DIR_PREFIX = 'public/';

/**
 * Links a site-root image URL (`/lib/button.png`) through the path from a markdown file
 * to the site's `public/` directory (`../../public`), so the image also shows in editors
 * and on GitHub. Other URLs are returned unchanged.
 */
export function toRelativePublicUrl(imageUrl: string, publicPath: string | undefined): string {
  // `//host/path` is protocol-relative, so it points at another site rather than `public/`.
  if (!publicPath || !imageUrl.startsWith('/') || imageUrl.startsWith('//')) {
    return imageUrl;
  }
  const prefix = publicPath.replaceAll('\\', '/');
  return `${prefix.endsWith('/') ? prefix.slice(0, -1) : prefix}${imageUrl}`;
}

/**
 * Reverses `toRelativePublicUrl`: a URL that climbs with `../` into a `public/` directory
 * becomes the site-root URL the file is served at. Other URLs are returned unchanged.
 */
export function fromRelativePublicUrl(imageUrl: string): string {
  let rest = imageUrl;
  while (rest.startsWith('../')) {
    rest = rest.slice('../'.length);
  }
  if (rest !== imageUrl && rest.startsWith(PUBLIC_DIR_PREFIX)) {
    return `/${rest.slice(PUBLIC_DIR_PREFIX.length)}`;
  }
  return imageUrl;
}

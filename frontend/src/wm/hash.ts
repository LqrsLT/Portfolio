// The url contract is a bare project slug: /#esread opens that detail tile.
// Anything that is not slug-shaped is treated as no deep link at all.
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugFromHash(hash: string): string | null {
  const slug = hash.replace(/^#/, '').trim();
  return SLUG_PATTERN.test(slug) ? slug : null;
}

export function readHashSlug(): string | null {
  return slugFromHash(window.location.hash);
}

// replaceState keeps the back button useful: opening tiles is not navigation, so
// it should not pile up history entries.
export function writeHashSlug(slug: string | null): void {
  const url = slug ? `#${slug}` : window.location.pathname + window.location.search;
  window.history.replaceState(null, '', url);
}

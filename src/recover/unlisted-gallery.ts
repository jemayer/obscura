import type { GalleryEntry } from '../types.js';
import { parseGalleryPage } from './parse-gallery.js';
import { unlistedGalleryWarning } from './report.js';
import type { RecoveryWarning } from './types.js';

export interface RecoveredUnlistedGallery {
  readonly entry: GalleryEntry;
  /** The gallery page, for its own text; null when it couldn't be fetched. */
  readonly html: string | null;
  readonly warnings: readonly RecoveryWarning[];
}

/**
 * An unlisted gallery is in no list, so recovery knows its slug only from its
 * photos' URLs. Since 0.5.0 it has a page of its own (obscura-cgf1): fetch it
 * for the real title, description and layout. A site built before has none,
 * so the entry is made up from the slug.
 */
export async function recoverUnlistedGallery(
  slug: string,
  baseUrl: string,
  listedSlugs: ReadonlySet<string>,
  fetchText: (url: string) => Promise<string>,
): Promise<RecoveredUnlistedGallery> {
  const url = `${baseUrl}/photography/${encodeURIComponent(slug)}/`;
  try {
    const html = await fetchText(url);
    const parsed = parseGalleryPage(html, url, listedSlugs);
    return {
      entry: { ...parsed.value.entry, listed: false },
      html,
      warnings: parsed.warnings,
    };
  } catch (e) {
    // Only a missing page means a site built before 0.5.0
    const message = e instanceof Error ? e.message : String(e);
    return {
      entry: { slug, title: slug, listed: false },
      html: null,
      warnings: [
        message.startsWith('HTTP 404')
          ? unlistedGalleryWarning(slug)
          : {
              category: 'gallery',
              subject: slug,
              message: `unlisted gallery page failed to fetch/parse: ${message}; title derived from slug, no description/layout available`,
            },
      ],
    };
  }
}

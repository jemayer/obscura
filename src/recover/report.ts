import type { GalleryEntry, SiteConfig } from '../types.js';
import type { RecoveryWarning } from './types.js';

export interface ReportInput {
  readonly sourceUrl: string;
  readonly identifiedTheme: string;
  readonly identifiedVersion: string | null;
  readonly buildTimestamp: string | null;
  readonly counts: {
    readonly galleries: number;
    readonly photos: number;
    readonly posts: number;
    readonly pages: number;
  };
  readonly warnings: readonly RecoveryWarning[];
}

const CATEGORY_TITLES: Readonly<Record<RecoveryWarning['category'], string>> = {
  identify: 'Identification',
  site: 'Site config',
  gallery: 'Galleries',
  photo: 'Photos',
  post: 'Posts',
  page: 'Pages',
  image: 'Images',
  sitemap: 'Sitemap',
};

/**
 * Settings recovery never restores. A site on the defaults looks the same
 * without them, so every report lists them. Keep in step with docs/cli.md.
 */
const UNRECOVERED_SITE_SETTINGS: readonly (keyof SiteConfig)[] = [
  'recent_shots_count',
  'gallery_default_layout',
  'photo_display_fields',
  'lightbox_display_fields',
  'images',
  'allow_config_edits',
];
const UNRECOVERED_GALLERY_SETTINGS: readonly (keyof GalleryEntry)[] = [
  'layout',
];

function codeList(names: readonly string[]): string {
  return names.map((name) => `\`${name}\``).join(', ');
}

export function formatReport(input: ReportInput): string {
  const lines: string[] = [];
  lines.push('# Recovery Report');
  lines.push('');
  lines.push(`Source: ${input.sourceUrl}`);
  lines.push(`Upstream theme: \`${input.identifiedTheme}\``);
  lines.push(
    `Upstream Obscura version: ${input.identifiedVersion ?? '_(unknown — older site)_'}`,
  );
  if (input.buildTimestamp) {
    lines.push(`Upstream build timestamp: ${input.buildTimestamp}`);
  }
  lines.push('');
  lines.push('## Recovered counts');
  lines.push('');
  lines.push(`- Galleries: ${String(input.counts.galleries)}`);
  lines.push(`- Photos: ${String(input.counts.photos)}`);
  lines.push(`- Blog posts: ${String(input.counts.posts)}`);
  lines.push(`- Pages of your own: ${String(input.counts.pages)}`);
  lines.push('');
  lines.push(
    "Hidden photos (`listed: false`) are recovered only when a photo shortcode in a post, page, gallery text or the homepage text shows them, or when they are the `hero_image`; an ordinary link isn't enough, and others can't be found.",
  );
  lines.push('');
  lines.push('## Check by hand');
  lines.push('');
  lines.push(
    "Recovery doesn't restore these settings. If you had changed them, set them again; until then, the defaults apply.",
  );
  lines.push('');
  lines.push(`- \`site.yaml\`: ${codeList(UNRECOVERED_SITE_SETTINGS)}`);
  lines.push(`- \`galleries.yaml\`: ${codeList(UNRECOVERED_GALLERY_SETTINGS)}`);
  lines.push('');

  if (input.warnings.length === 0) {
    lines.push('## Issues');
    lines.push('');
    lines.push('_No other problems found._');
    lines.push('');
    return lines.join('\n');
  }

  const grouped = new Map<RecoveryWarning['category'], RecoveryWarning[]>();
  for (const w of input.warnings) {
    const list = grouped.get(w.category) ?? [];
    list.push(w);
    grouped.set(w.category, list);
  }

  for (const [category, list] of grouped) {
    lines.push(`## ${CATEGORY_TITLES[category]}`);
    lines.push('');
    for (const w of list) {
      lines.push(`- \`${w.subject}\` — ${w.message}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

/**
 * The warning for an unlisted gallery whose page can't be fetched: sites
 * built before 0.5.0 build none (obscura-cgf1), so the entry is made up from
 * the slug.
 */
export function unlistedGalleryWarning(slug: string): RecoveryWarning {
  return {
    category: 'gallery',
    subject: slug,
    message:
      'unlisted gallery without a page of its own (built before Obscura 0.5.0); title derived from slug, no description/layout available',
  };
}

import type { SiteConfig } from '../types.js';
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
  /** Whether the pages gave away the site's default layout and every gallery's. */
  readonly layoutsRead: {
    readonly siteDefault: boolean;
    readonly galleries: boolean;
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
 * without them, so every report lists them. The gallery layouts are added when
 * they couldn't be read. Keep in step with docs/cli.md.
 */
const UNRECOVERED_SITE_SETTINGS: readonly (keyof SiteConfig)[] = [
  'recent_shots_count',
  'photo_display_fields',
  'lightbox_display_fields',
  'images',
  'read_gps_from_files',
  'allow_config_edits',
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
  const siteSettings = input.layoutsRead.siteDefault
    ? UNRECOVERED_SITE_SETTINGS
    : [...UNRECOVERED_SITE_SETTINGS, 'gallery_default_layout'];
  lines.push(`- \`site.yaml\`: ${codeList(siteSettings)}`);
  if (!input.layoutsRead.galleries) {
    lines.push('- `galleries.yaml`: `layout`');
  }
  if (!input.layoutsRead.siteDefault || !input.layoutsRead.galleries) {
    lines.push('');
    lines.push(
      "Some themes, such as Newspaper and Boutique, don't use the layout settings (`gallery_default_layout` and `layout`).",
    );
  }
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

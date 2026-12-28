import type { Message } from './messages.js';
import { slugify } from './slugs.js';

interface Named {
  /** The file name without .md, as it goes into the URL. */
  readonly slug: string;
}

/**
 * Whether a file name makes a good URL as it is: what the slug rules would
 * leave unchanged, so other scripts (東京) are fine. So are underscores, which
 * the rules would replace, but which do no harm. Compared in NFC, because
 * macOS may hand back a name in NFD.
 */
function isGoodName(name: string): boolean {
  const compared = name.normalize('NFC').replaceAll('_', '');
  return slugify(compared) === compared;
}

/** ` → better-name.md`; empty when the name has no letter or digit. */
function suggestion(name: string): string {
  if (!/[\p{L}\p{N}]/u.test(name)) return '';
  // A dot separates (v1.0 → v1-0), where slugify would drop it
  return ` → ${slugify(name.replaceAll('.', '-'))}.md`;
}

function badNames(folder: string, files: readonly Named[]): string[] {
  return files
    .map((f) => f.slug)
    .filter((name) => !isGoodName(name))
    .sort()
    .map((name) => `- site/content/${folder}/${name}.md${suggestion(name)}`);
}

interface Section {
  readonly overview: string;
  /** When the overview exists and wins; without it, the page always wins. */
  readonly when?: string;
}

/** The sections whose overview has the address of a page of that name. */
const SECTIONS: ReadonlyMap<string, Section> = new Map([
  ['photography', { overview: 'gallery overview' }],
  ['blog', { overview: 'blog overview' }],
  ['tags', { overview: 'tag overview', when: 'a photo has a tag' }],
  [
    'locations',
    { overview: 'location overview', when: 'a photo has a location' },
  ],
]);

/**
 * The section a page collides with. Ignores case: on macOS and Windows,
 * Blog/ and blog/ are one folder in dist/.
 */
function sectionOf(page: Named): Section | undefined {
  return SECTIONS.get(page.slug.toLowerCase());
}

/**
 * Only a warning, because someone may replace an overview on purpose
 * (obscura-0p11). Pages are rendered after the gallery and blog overviews,
 * and before those of tags and locations: see renderAll().
 */
function sectionWarnings(pages: readonly Named[]): Message[] {
  return pages.flatMap((page): Message[] => {
    const section = sectionOf(page);
    if (section === undefined) return [];
    const { overview, when } = section;
    const same = `Page site/content/pages/${page.slug}.md has the same address as the ${overview} (/${page.slug.toLowerCase()}/)`;
    return [
      when === undefined
        ? {
            kind: 'warning',
            text: `${same} and replaces it.`,
            details: [
              'Rename the page, unless you replace the overview on purpose.',
            ],
          }
        : {
            kind: 'warning',
            text: `${same}.`,
            details: [
              `Rename the page: it isn't on the site as soon as ${when}.`,
            ],
          },
    ];
  });
}

/**
 * Warn about file names of posts and pages with spaces, umlauts and the like.
 * Unlike photo names they aren't turned into slugs, because that would move
 * published pages (ADR-019, addendum). One warning for all, and one for each
 * page named like a section.
 */
export function fileNameWarnings(
  posts: readonly Named[],
  pages: readonly Named[],
): readonly Message[] {
  const files = [
    ...badNames('posts', posts),
    ...badNames(
      'pages',
      // Blog.md → blog.md would be no better
      pages.filter((page) => sectionOf(page) === undefined),
    ),
  ];
  const sections = sectionWarnings(pages);
  if (files.length === 0) return sections;
  return [
    {
      kind: 'warning',
      text:
        files.length === 1
          ? '1 file name makes an awkward or broken web address:'
          : `${String(files.length)} file names make awkward or broken web addresses:`,
      details: [
        ...files,
        'Best rename them before you publish. Renaming changes the address: links to the old one stop working.',
      ],
    },
    ...sections,
  ];
}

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

/**
 * Warn about file names of posts and pages with spaces, umlauts and the like.
 * Unlike photo names they aren't turned into slugs, because that would move
 * published pages (ADR-019, addendum). One warning for all, or none.
 */
export function fileNameWarnings(
  posts: readonly Named[],
  pages: readonly Named[],
): readonly Message[] {
  const files = [...badNames('posts', posts), ...badNames('pages', pages)];
  if (files.length === 0) return [];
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
  ];
}

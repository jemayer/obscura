import { OTHER_FOLDER } from './args.js';
import type { Message } from '../messages.js';

/**
 * What a recovery counted or recovered: content, not what a build makes of it.
 * `pages` are the user's own, in site/content/pages/.
 */
export interface RecoveryCounts {
  readonly galleries: number;
  readonly photos: number;
  readonly posts: number;
  readonly pages: number;
}

function count(n: number, one: string, many: string): string {
  return `${String(n)} ${n === 1 ? one : many}`;
}

function counts(c: RecoveryCounts): string {
  return [
    count(c.galleries, 'gallery', 'galleries'),
    count(c.photos, 'photo', 'photos'),
    count(c.posts, 'blog post', 'blog posts'),
    count(c.pages, 'page of your own', 'pages of your own'),
  ].join(', ');
}

export function identifiedMessage(
  version: string | null,
  theme: string,
): Message {
  return {
    kind: 'status',
    text: `Identified Obscura ${version ?? '(unknown version)'}, theme ${theme}`,
  };
}

export function sitemapMessage(c: RecoveryCounts): Message {
  return { kind: 'status', text: `Sitemap: ${counts(c)}` };
}

/** Photos found through links, beyond the sitemap's (unlisted galleries). */
export function linkedPhotosMessage(n: number): Message {
  return {
    kind: 'status',
    text: `Linked from posts, pages, gallery texts and the homepage: ${count(n, 'more photo', 'more photos')}`,
  };
}

/** Where the report is; a warning when it has warnings to read. */
export function reportMessage(warnings: number, reportPath: string): Message {
  if (warnings === 0) return { kind: 'status', text: `Report: ${reportPath}` };
  return {
    kind: 'warning',
    text: `${count(warnings, 'warning', 'warnings')}, details in the report:`,
    details: [reportPath],
  };
}

/**
 * The end of every successful recovery. The second line is there because the
 * next build reports far more pages (obscura-z3x6).
 */
export function recoveredLine(c: RecoveryCounts): string {
  return [
    `✓ Recovered the content of your site: ${counts(c)}`,
    '  The build creates more pages from it, e.g. one for each photo, tag and location.',
  ].join('\n');
}

export function targetNotEmptyMessage(): Message {
  return {
    kind: 'error',
    text: 'site/ already exists and is non-empty in the target directory.',
    details: [`Move it away, ${OTHER_FOLDER}`],
  };
}

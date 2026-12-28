import { OTHER_FOLDER } from './args.js';
import type { Message } from '../messages.js';

/** What a recovery counted or recovered. */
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
    count(c.posts, 'post', 'posts'),
    count(c.pages, 'page', 'pages'),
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

/** The last line of every successful recovery. */
export function recoveredLine(c: RecoveryCounts): string {
  return `✓ Recovered ${counts(c)}`;
}

export function targetNotEmptyMessage(): Message {
  return {
    kind: 'error',
    text: 'site/ already exists and is non-empty in the target directory.',
    details: [`Move it away, ${OTHER_FOLDER}`],
  };
}

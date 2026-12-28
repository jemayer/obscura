import { describe, it, expect } from 'vitest';
import {
  identifiedMessage,
  linkedPhotosMessage,
  recoveredLine,
  reportMessage,
  sitemapMessage,
  targetNotEmptyMessage,
} from '../../src/recover/output.js';
import { renderMessage } from '../../src/messages.js';

// npm run recover prints like a build: status lines, warnings, a summary
// (obscura-9327).

const COUNTS = { galleries: 6, photos: 319, posts: 4, pages: 2 };

describe('recovery output', () => {
  it('reports what it identified as a status line', () => {
    expect(renderMessage(identifiedMessage('0.4.2', 'kiezkicker'))).toBe(
      '→ Identified Obscura 0.4.2, theme kiezkicker',
    );
    expect(renderMessage(identifiedMessage(null, 'editorial'))).toBe(
      '→ Identified Obscura (unknown version), theme editorial',
    );
  });

  it('counts the sitemap, singular and plural', () => {
    expect(
      renderMessage(
        sitemapMessage({ galleries: 5, photos: 319, posts: 1, pages: 0 }),
      ),
    ).toBe(
      '→ Sitemap: 5 galleries, 319 photos, 1 blog post, 0 pages of your own',
    );
  });

  it('counts the photos found through links as a status line', () => {
    expect(renderMessage(linkedPhotosMessage(1))).toBe(
      '→ Linked from posts, pages, gallery texts and the homepage: 1 more photo',
    );
    expect(renderMessage(linkedPhotosMessage(12))).toBe(
      '→ Linked from posts, pages, gallery texts and the homepage: 12 more photos',
    );
  });

  it('points to the report as a warning when there are warnings', () => {
    const message = reportMessage(1, '/x/recovery-report.md');
    expect(message.kind).toBe('warning');
    expect(renderMessage(message)).toBe(
      '⚠ 1 warning, details in the report:\n  /x/recovery-report.md',
    );
    expect(renderMessage(reportMessage(3, '/x/r.md'))).toContain('3 warnings,');
  });

  it('names the report as a status line without warnings', () => {
    expect(renderMessage(reportMessage(0, '/x/recovery-report.md'))).toBe(
      '→ Report: /x/recovery-report.md',
    );
  });

  it('ends with what it recovered, not to be mistaken for what a build creates', () => {
    expect(recoveredLine(COUNTS)).toBe(
      '✓ Recovered the content of your site: 6 galleries, 319 photos, 4 blog posts, 2 pages of your own\n' +
        '  The build creates more pages from it, e.g. one for each photo, tag and location.',
    );
    expect(recoveredLine({ galleries: 1, photos: 1, posts: 1, pages: 1 })).toBe(
      '✓ Recovered the content of your site: 1 gallery, 1 photo, 1 blog post, 1 page of your own\n' +
        '  The build creates more pages from it, e.g. one for each photo, tag and location.',
    );
  });

  it('refuses a target with a site/ folder as an error with what to do', () => {
    expect(renderMessage(targetNotEmptyMessage())).toBe(
      '✗ site/ already exists and is non-empty in the target directory.\n' +
        '  Move it away, or recover into another folder: npm run recover -- <url> <folder>',
    );
  });
});

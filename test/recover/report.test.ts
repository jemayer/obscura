import { describe, it, expect } from 'vitest';
import {
  formatReport,
  unlistedGalleryWarning,
} from '../../src/recover/report.js';

describe('formatReport', () => {
  it('renders a Markdown report grouped by category', () => {
    const report = formatReport({
      sourceUrl: 'https://example.com',
      identifiedVersion: '0.2.1',
      identifiedTheme: 'editorial',
      buildTimestamp: '20260101-12:00:00',
      counts: { galleries: 1, photos: 3, posts: 1, pages: 2 },
      layoutsRead: { siteDefault: false, galleries: false },
      warnings: [
        {
          category: 'identify',
          subject: 'theme',
          message: 'assumed editorial',
        },
        {
          category: 'photo',
          subject: 'sample/sample-02',
          message: 'no caption',
        },
        {
          category: 'image',
          subject: 'sample/sample-03',
          message: 'download failed',
        },
      ],
    });
    expect(report).toContain('# Recovery Report');
    expect(report).toContain('https://example.com');
    expect(report).toContain('- Blog posts: 1\n- Pages of your own: 2\n');
    expect(report).toContain('## Identification');
    expect(report).toContain('## Photos');
    expect(report).toContain('sample/sample-02');
    expect(report).toContain('## Images');
    expect(report).toContain('sample/sample-03');
  });

  it('lists the settings to check by hand, even without warnings', () => {
    const report = formatReport({
      sourceUrl: 'https://example.com',
      identifiedTheme: 'editorial',
      identifiedVersion: '0.2.1',
      buildTimestamp: null,
      counts: { galleries: 0, photos: 0, posts: 0, pages: 0 },
      layoutsRead: { siteDefault: false, galleries: false },
      warnings: [],
    });
    for (const setting of [
      'recent_shots_count',
      'gallery_default_layout',
      'photo_display_fields',
      'lightbox_display_fields',
      'images',
      'read_gps_from_files',
      'allow_config_edits',
      'layout',
    ]) {
      expect(report).toContain(`\`${setting}\``);
    }
    expect(report).toContain('## Check by hand');
    expect(report).toContain(
      "- `galleries.yaml`: `layout`\n\nSome themes, such as Newspaper and Boutique, don't use the layout settings",
    );
    expect(report).toContain('_No other problems found._');
    expect(report).not.toContain('Everything detected was extracted');
  });

  it('leaves out the layout settings that were recovered (obscura-72c6)', () => {
    const report = formatReport({
      sourceUrl: 'https://example.com',
      identifiedTheme: 'editorial',
      identifiedVersion: '0.6.1',
      buildTimestamp: null,
      counts: { galleries: 1, photos: 1, posts: 0, pages: 0 },
      layoutsRead: { siteDefault: true, galleries: true },
      warnings: [],
    });
    expect(report).toContain('`recent_shots_count`');
    expect(report).not.toContain('`gallery_default_layout`');
    expect(report).not.toContain('`galleries.yaml`');
    expect(report).not.toContain("don't use the layout settings");
  });
});

describe('unlistedGalleryWarning', () => {
  it('says the gallery page was missing, so the title comes from the slug', () => {
    const warning = unlistedGalleryWarning('post-assets');
    expect(warning.category).toBe('gallery');
    expect(warning.subject).toBe('post-assets');
    expect(warning.message).toBe(
      'unlisted gallery without a page of its own (built before Obscura 0.5.0); title derived from slug, no description/layout available',
    );
  });
});

describe('formatReport: hidden photos', () => {
  it('says which hidden photos can be recovered, right after the counts', () => {
    const report = formatReport({
      sourceUrl: 'https://example.com',
      identifiedVersion: '0.5.0',
      identifiedTheme: 'editorial',
      buildTimestamp: null,
      counts: { galleries: 1, photos: 1, posts: 0, pages: 0 },
      layoutsRead: { siteDefault: false, galleries: false },
      warnings: [],
    });
    expect(report).toContain(
      "- Pages of your own: 0\n\nHidden photos (`listed: false`) are recovered only when a photo shortcode in a post, page, gallery text or the homepage text shows them, or when they are the `hero_image`; an ordinary link isn't enough, and others can't be found.\n",
    );
  });
});

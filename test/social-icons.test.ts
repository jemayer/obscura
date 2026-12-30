import { describe, it, expect } from 'vitest';
import { resolve } from 'node:path';
import nunjucks from 'nunjucks';
import * as cheerio from 'cheerio';

// The `obscura` platform links to Obscura itself, a credit rather than the
// site owner's own profile: it gets the Obscura mark and no rel="me", while
// every other platform keeps rel="me" (Mastodon verification needs it).

const THEMES = ['editorial', 'kiezkicker', 'newspaper', 'boutique'] as const;

function renderIcons(theme: string): cheerio.CheerioAPI {
  const env = new nunjucks.Environment(
    new nunjucks.FileSystemLoader(
      resolve(import.meta.dirname, '..', 'themes', theme, 'templates'),
    ),
  );
  const html = env.render('partials/social-icons.html', {
    site: {
      social_links: [
        { platform: 'github', url: 'https://github.com/x' },
        { platform: 'obscura', url: 'https://obscura.md' },
      ],
    },
  });
  return cheerio.load(html);
}

describe.each(THEMES)('%s social icons', (theme) => {
  it('draws the Obscura mark', () => {
    const $ = renderIcons(theme);
    const link = $('a[href="https://obscura.md"]');
    expect(link.find('svg.social-links__icon').length).toBe(1);
    expect(link.find('circle[cx="12"][cy="5"]').length).toBe(1);
  });

  it('announces the obscura link as "Made with Obscura"', () => {
    const $ = renderIcons(theme);
    expect($('a[href="https://obscura.md"]').attr('aria-label')).toBe(
      'Made with Obscura',
    );
    expect($('a[href="https://github.com/x"]').attr('aria-label')).toBe(
      'github',
    );
  });

  it('leaves rel="me" off the obscura link only', () => {
    const $ = renderIcons(theme);
    expect($('a[href="https://obscura.md"]').attr('rel')).toBe('noopener');
    expect($('a[href="https://github.com/x"]').attr('rel')).toBe('me noopener');
  });
});

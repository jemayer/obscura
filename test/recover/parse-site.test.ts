import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseHomepage } from '../../src/recover/parse-site.js';

const fixture = (name: string): string =>
  readFileSync(resolve(import.meta.dirname, 'fixtures', name), 'utf-8');

describe('parseHomepage', () => {
  it('recognises a link to obscura.md', () => {
    const html =
      '<html><head><title>T</title>' +
      '<meta property="og:url" content="https://example.com/"></head>' +
      '<body><footer>' +
      '<ul class="social-links"><li>' +
      '<a class="social-links__link" href="https://obscura.md/imprint/">obscura</a>' +
      '<a class="social-links__link" href="https://www.obscura.md/">obscura</a>' +
      '</li></ul></footer></body></html>';
    expect(parseHomepage(html, 'editorial').value.social_links).toEqual([
      { platform: 'obscura', url: 'https://obscura.md/imprint/' },
      { platform: 'obscura', url: 'https://www.obscura.md/' },
    ]);
  });

  it('takes the platform from the link label, for servers of its own', () => {
    // Bluesky, Mastodon and Pixelfed run on many servers: the domain alone
    // doesn't say which platform a link is (obscura-9327)
    const html =
      '<html><head><title>T</title>' +
      '<meta property="og:url" content="https://example.com/"></head>' +
      '<body><footer><ul class="social-links">' +
      '<li><a class="social-links__link" href="https://mu.social/profile/me" aria-label="bluesky"></a></li>' +
      '<li><a class="social-links__link" href="https://norden.social/@me" aria-label="mastodon"></a></li>' +
      '<li><a class="social-links__link" href="https://streetphotography.social/me" aria-label="pixelfed"></a></li>' +
      '<li><a class="social-links__link" href="https://obscura.md" aria-label="Made with Obscura"></a></li>' +
      '</ul></footer></body></html>';
    const result = parseHomepage(html, 'kiezkicker');
    expect(result.value.social_links).toEqual([
      { platform: 'bluesky', url: 'https://mu.social/profile/me' },
      { platform: 'mastodon', url: 'https://norden.social/@me' },
      { platform: 'pixelfed', url: 'https://streetphotography.social/me' },
      { platform: 'obscura', url: 'https://obscura.md' },
    ]);
    expect(result.warnings).toEqual([]);
  });

  it('reports a social link it cannot place instead of dropping it silently', () => {
    const html =
      '<html><head><title>T</title>' +
      '<meta property="og:url" content="https://example.com/"></head>' +
      '<body><footer><ul class="social-links">' +
      '<li><a class="social-links__link" href="https://example.org/me"></a></li>' +
      '</ul></footer></body></html>';
    const result = parseHomepage(html, 'editorial');
    expect(result.value.social_links).toEqual([]);
    expect(result.warnings).toContainEqual({
      category: 'site',
      subject: 'https://example.org/me',
      message:
        'social link skipped: its platform is unknown; add it to social_links in site.yaml by hand',
    });
  });

  it('reads the default photographer from the generator tag before the visible credit', () => {
    const page = (attr: string): string =>
      '<html><head><title>T</title>' +
      `<meta name="generator" content="Obscura x"${attr}>` +
      '<meta property="og:url" content="https://example.com/"></head>' +
      '<body><footer><span class="site-credit">Photography by Credit</span></footer></body></html>';
    expect(
      parseHomepage(page(' data-default-photographer="Jane Roe"'), 'editorial')
        .value.default_photographer,
    ).toBe('Jane Roe');
    expect(
      parseHomepage(page(''), 'newspaper').value.default_photographer,
    ).toBe('Credit');
  });

  it('reads the default gallery layout from the photo grid', () => {
    const html =
      '<html><head><title>T</title>' +
      '<meta property="og:url" content="https://example.com/"></head>' +
      '<body><div class="gallery-grid" data-default-layout="grid"></div></body></html>';
    expect(parseHomepage(html, 'editorial').value.gallery_default_layout).toBe(
      'grid',
    );
    expect(
      parseHomepage(fixture('homepage-bare.html'), 'editorial').value,
    ).not.toHaveProperty('gallery_default_layout');
  });

  it('extracts full site config from a rich homepage', () => {
    const html = fixture('homepage-full.html');
    const result = parseHomepage(html, 'editorial');
    expect(result.value.title).toBe('My Portfolio');
    expect(result.value.subtitle).toBe('Landscapes & Portraits');
    expect(result.value.description).toBe(
      'A portfolio of landscape and portrait photography.',
    );
    expect(result.value.base_url).toBe('https://example.com');
    expect(result.value.theme).toBe('editorial');
    expect(result.value.default_photographer).toBe('Jane Roe');
    expect(result.value.social_links).toEqual([
      { platform: 'bluesky', url: 'https://bsky.app/profile/jane' },
      { platform: 'github', url: 'https://github.com/jane' },
    ]);
    // We deliberately don't recover images config — it's not reliably derivable
    // from rendered HTML (srcsets include per-photo source-width variants that
    // aren't real breakpoints). Let the build fall back to its defaults.
    expect(result.value.images).toBeUndefined();
  });

  it('extracts hero_image from a homepage with a hero section', () => {
    const html = fixture('homepage-full.html');
    const result = parseHomepage(html, 'editorial');
    expect(result.value.hero_image).toBe('sample/sample-01');
  });

  it('extracts both hero images from a theme that shows a pair', () => {
    const img = (name: string, slug: string): string =>
      `<img class="${name}" src="/assets/images/sample/${slug}-800w.webp">`;
    const html = `<html><head><title>T</title><meta property="og:url" content="https://example.com/"></head><body>${img('hero__image', 'sample-01')}${img('hero__second-image', 'sample-02')}</body></html>`;
    const result = parseHomepage(html, 'editorial');
    expect(result.value.hero_image).toEqual([
      'sample/sample-01',
      'sample/sample-02',
    ]);
  });

  it('omits hero_image when no hero section is present', () => {
    const html = fixture('homepage-bare.html');
    const result = parseHomepage(html, 'editorial');
    expect(result.value.hero_image).toBeUndefined();
  });

  it('returns minimal config from a bare homepage without warnings beyond optionals', () => {
    const html = fixture('homepage-bare.html');
    const result = parseHomepage(html, 'editorial');
    expect(result.value.title).toBe('Plain Site');
    expect(result.value.base_url).toBe('https://plain.example');
    expect(result.value.subtitle).toBeUndefined();
    expect(result.value.description).toBeUndefined();
    expect(result.value.social_links).toEqual([]);
  });

  it('emits navigation when upstream menu differs from default', () => {
    const html = fixture('homepage-full.html');
    const result = parseHomepage(html, 'editorial');
    expect(result.value.navigation).toEqual([
      { label: 'Photography', url: 'photography' },
      { label: 'Blog', url: 'blog' },
      { label: 'About', url: '/about/' },
    ]);
  });

  it('keeps mail and phone links in the menu (obscura-06x4)', () => {
    const html = fixture('homepage-full.html').replace(
      '</nav>',
      '<a href="mailto:me@example.com">Mail</a></nav>',
    );
    expect(parseHomepage(html, 'editorial').value.navigation).toContainEqual({
      label: 'Mail',
      url: 'mailto:me@example.com',
    });
  });

  it('omits navigation when upstream uses the exact default menu', () => {
    const html = fixture('homepage-default-nav.html');
    const result = parseHomepage(html, 'editorial');
    expect(result.value.navigation).toBeUndefined();
  });
});

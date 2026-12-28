import { describe, expect, it } from 'vitest';
import { fileNameWarnings } from '../src/content-file-names.js';
import { renderMessage } from '../src/messages.js';

// Post and page file names go into the URL as they are (obscura-sbb5)

const HINT =
  '  Best rename them before you publish. Renaming changes the address: links to the old one stop working.';

const warnings = (posts: string[], pages: string[] = []): string[] =>
  fileNameWarnings(
    posts.map((slug) => ({ slug })),
    pages.map((slug) => ({ slug })),
  ).map(renderMessage);

describe('fileNameWarnings', () => {
  it('accepts lowercase letters, digits and hyphens', () => {
    expect(warnings(['first-shoot', '2026-03-20-berlin'], ['about'])).toEqual(
      [],
    );
  });

  it('names a file and a better name', () => {
    expect(warnings(['Mein Köln Post'])).toEqual([
      '⚠ 1 file name makes an awkward or broken web address:\n' +
        `  - site/content/posts/Mein Köln Post.md → mein-koeln-post.md\n${HINT}`,
    ]);
  });

  it('lists posts and pages in one warning, by name', () => {
    expect(warnings(['b b', 'a a'], ['Über mich'])).toEqual([
      '⚠ 3 file names make awkward or broken web addresses:\n' +
        '  - site/content/posts/a a.md → a-a.md\n' +
        '  - site/content/posts/b b.md → b-b.md\n' +
        `  - site/content/pages/Über mich.md → ueber-mich.md\n${HINT}`,
    ]);
  });

  it.each([
    ['About', 'about.md'],
    ['crème', 'creme.md'],
    ['what?', 'what.md'],
    ['roll #3', 'roll-3.md'],
    ['v1.0', 'v1-0.md'],
  ])('suggests a name for %s', (name, better) => {
    expect(warnings([name])[0]).toContain(`${name}.md → ${better}\n`);
  });

  it('leaves underscores alone', () => {
    expect(warnings(['first_shoot'])).toEqual([]);
  });

  it('leaves other scripts alone, also as macOS may store them', () => {
    expect(warnings(['東京', 'москва', 'が', 'が'.normalize('NFD')])).toEqual(
      [],
    );
  });

  it('suggests nothing when no letter or digit is left', () => {
    expect(warnings(['📷'])[0]).toContain('- site/content/posts/📷.md\n');
  });
});

// A page and a section's overview can't share an address (obscura-0p11)
describe('pages named like a section', () => {
  it.each([
    ['photography', 'gallery overview'],
    ['blog', 'blog overview'],
  ])('%s.md replaces the overview', (name, overview) => {
    expect(warnings([], [name])).toEqual([
      `⚠ Page site/content/pages/${name}.md has the same address as the ${overview} (/${name}/) and replaces it.\n` +
        '  Rename the page, unless you replace the overview on purpose.',
    ]);
  });

  it.each([
    ['tags', 'tag overview', 'a photo has a tag'],
    ['locations', 'location overview', 'a photo has a location'],
  ])('%s.md is replaced by the overview', (name, overview, when) => {
    expect(warnings([], [name])).toEqual([
      `⚠ Page site/content/pages/${name}.md has the same address as the ${overview} (/${name}/) and is replaced by it as soon as ${when}.\n` +
        '  Rename the page.',
    ]);
  });

  it('ignores case, and never suggests the name of a section', () => {
    const shown = warnings([], ['Blog']);
    expect(shown).toHaveLength(1);
    expect(shown[0]).toContain('site/content/pages/Blog.md has the same');
  });

  it('leaves posts alone: they are below /blog/', () => {
    expect(warnings(['blog', 'tags'])).toEqual([]);
  });
});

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

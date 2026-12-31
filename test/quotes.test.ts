import { describe, it, expect } from 'vitest';
import * as cheerio from 'cheerio';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadPage } from '../src/markdown.js';
import { createTurndown } from '../src/recover/turndown.js';
import { SlugIndex } from '../src/slugs.js';

async function render(markdown: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'quotes-'));
  try {
    const file = join(dir, 'about.md');
    await writeFile(file, `---\ntitle: Test\n---\n\n${markdown}\n`);
    return (await loadPage(file, new SlugIndex(), '')).renderedContent;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const sourceOf = async (markdown: string): Promise<string | undefined> => {
  const source = cheerio.load(await render(markdown))('.quote-source');
  return source.length > 0 ? source.text() : undefined;
};

describe('the source of a quote (obscura-42ds)', () => {
  it('marks quote, dash and source, and keeps the text', async () => {
    const html = await render('> „Color is joy.“ — Ernst Haas');
    expect(html).toContain(
      '<p><span class="quote-text">„Color is joy.“</span>' +
        '<span class="quote-dash"> — </span>' +
        '<span class="quote-source">Ernst Haas</span></p>',
    );
  });

  it.each([
    ['English quotation marks', '> “A.” — Saul Leiter', 'Saul Leiter'],
    ['straight quotation marks', '> "A." - Saul Leiter', 'Saul Leiter'],
    ['guillemets and an en dash', '> »A.« – Saul Leiter', 'Saul Leiter'],
    ['no space around an em dash', '> “A.”—Saul Leiter', 'Saul Leiter'],
    ['a full stop after the mark', '> „A“. — Saul Leiter', 'Saul Leiter'],
    ['a line of its own', '> »A.«\n> — Saul Leiter', 'Saul Leiter'],
    ['a line break', '> »A.«  \n> — Saul Leiter', 'Saul Leiter'],
    ['a paragraph of its own', '> »A.«\n>\n> — Saul Leiter', 'Saul Leiter'],
    ['marked text in the quote', '> »A <u>b.</u>« – Leiter', 'Leiter'],
    ['a dash in the quote', '> »A – b.« – Leiter', 'Leiter'],
    ['a dash in the name', '> »A.« – Leiter - New York', 'Leiter - New York'],
    ['a link and a title', '> »A.« – [Leiter](/x), *Early*', 'Leiter, Early'],
    ['quoted words in the source', '> »A.« — Clarke, "B"', 'Clarke, "B"'],
  ])('finds it with %s', async (_, markdown, expected) => {
    expect(await sourceOf(markdown)).toBe(expected);
  });

  it.each([
    ['a dash without a quotation mark', '> Shorter than here – more follows.'],
    ['no dash', '> »Alone you are faster.«'],
    ['nothing after the dash', '> »A.« —'],
    ['a long text after the dash', `> »A.« – ${'and then '.repeat(20)}`],
    ['a hyphenated word', '> The »A«-Team'],
    ['text outside a quote', '»A.« — Saul Leiter'],
    ['more text below it', '> »A.« — Leiter\n>\n> And more.'],
    ['a tag closed after the dash', '> <u>»A.« — Leiter</u>'],
  ])('leaves %s alone', async (_, markdown) => {
    expect(await sourceOf(markdown)).toBeUndefined();
  });

  it('marks every paragraph of a longer quote', async () => {
    const $ = cheerio.load(await render('> »A.\n>\n> B.« — Leiter'));
    expect(
      $('.quote-text')
        .toArray()
        .map((el) => $(el).text()),
    ).toEqual(['»A.', 'B.«']);
  });

  it('puts no span around a photo', async () => {
    const html = await render('> ![A cat](/cat.jpg)');
    expect(html).not.toContain('<span');
  });

  it.each([
    '> »Color is joy.« – Ernst Haas',
    '> »Color is joy.«  \n> — Ernst Haas',
    '> »Color is joy.«\n> \n> — Ernst Haas',
    '> »Color <u>is joy.</u>« — *Ernst Haas*',
  ])('comes back from recovery as written: %j', async (markdown) => {
    const back = createTurndown().turndown(await render(markdown));
    expect(back.replaceAll('_', '*')).toBe(markdown);
  });
});

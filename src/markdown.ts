import { readFile, readdir } from 'node:fs/promises';
import { resolve, extname, basename } from 'node:path';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkFrontmatter from 'remark-frontmatter';
import remarkRehype from 'remark-rehype';
import rehypeStringify from 'rehype-stringify';
import type { Root, Element } from 'hast';
import { visit } from 'unist-util-visit';
import type {
  BlogPost,
  BlogPostFrontmatter,
  Page,
  PageFrontmatter,
} from './types.js';
import type { SlugIndex } from './slugs.js';
import { parseContentDate } from './dates.js';
import { excerpt } from './excerpt.js';
import { rehypeQuotes } from './quotes.js';
import { parseYamlFile } from './yaml-errors.js';

// ---------------------------------------------------------------------------
// Shortcode parsing
// ---------------------------------------------------------------------------

const SHORTCODE_REGEX = /\{\{<\s*photo\s+"([^"]+)"\s*>\}\}/g;

const markdownParser = unified().use(remarkParse);

/** `content` with inline and fenced code replaced by a space. */
function withoutCode(content: string): string {
  let text = '';
  let end = 0;
  visit(markdownParser.parse(content), ['code', 'inlineCode'], (node) => {
    const start = node.position?.start.offset;
    const stop = node.position?.end.offset;
    if (start === undefined || stop === undefined) return;
    text += `${content.slice(end, start)} `;
    end = stop;
  });
  return text + content.slice(end);
}

/**
 * The photos named by shortcodes. Those in code are examples: the page shows
 * them as written (replaceShortcodes in rendering.ts), so they need no photo
 * (obscura-fzty).
 */
export function extractShortcodes(markdown: string): string[] {
  const content = withoutCode(markdown);
  const slugs: string[] = [];
  let match: RegExpExecArray | null;
  // Reset lastIndex to ensure we start from the beginning
  SHORTCODE_REGEX.lastIndex = 0;
  while ((match = SHORTCODE_REGEX.exec(content)) !== null) {
    const slug = match[1];
    if (slug) {
      slugs.push(slug);
    }
  }
  return slugs;
}

export function resolveShortcodes(
  rawSlugs: readonly string[],
  slugIndex: SlugIndex,
  filePath: string,
): string[] {
  return rawSlugs.map((slug) => {
    try {
      return slugIndex.resolve(slug);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Error in ${filePath}: ${message}`, { cause: error });
    }
  });
}

// ---------------------------------------------------------------------------
// Frontmatter extraction
// ---------------------------------------------------------------------------

interface RawBlogFrontmatter {
  title?: string;
  date?: string | Date;
  tags?: string[];
  summary?: string;
}

/** `folder` is where the file lies in site/content/, for the error message. */
function parseFrontmatter(
  raw: string,
  folder: 'posts' | 'pages',
  filePath: string,
): unknown {
  // One line before the frontmatter: the opening ---
  return parseYamlFile(raw, `site/content/${folder}/${basename(filePath)}`, 1);
}

function isRawFrontmatter(value: unknown): value is RawBlogFrontmatter {
  return typeof value === 'object' && value !== null;
}

function parseBlogFrontmatter(
  raw: string,
  filePath: string,
): BlogPostFrontmatter {
  const parsed = parseFrontmatter(raw, 'posts', filePath);
  if (!isRawFrontmatter(parsed) || !parsed.title || !parsed.date) {
    throw new Error(
      `Invalid frontmatter in ${filePath}: title and date are required`,
    );
  }

  const date = parseContentDate(parsed.date);
  if (date === undefined) {
    throw new Error(`Invalid date in frontmatter of ${filePath}`);
  }

  const result: BlogPostFrontmatter = {
    title: parsed.title,
    date,
    tags: parsed.tags ?? [],
  };

  if (parsed.summary !== undefined) {
    return { ...result, summary: parsed.summary };
  }

  return result;
}

interface RawPageFrontmatter {
  title?: string;
}

function isRawPageFrontmatter(value: unknown): value is RawPageFrontmatter {
  return typeof value === 'object' && value !== null;
}

function parsePageFrontmatter(raw: string, filePath: string): PageFrontmatter {
  const parsed = parseFrontmatter(raw, 'pages', filePath);
  if (!isRawPageFrontmatter(parsed) || !parsed.title) {
    throw new Error(`Invalid frontmatter in ${filePath}: title is required`);
  }
  return { title: parsed.title };
}

// ---------------------------------------------------------------------------
// Markdown rendering
// ---------------------------------------------------------------------------

/**
 * Rehype plugin that prepends basePath to root-relative href and src attributes.
 */
function rehypeBasePath(basePath: string) {
  return () => (tree: Root) => {
    if (!basePath) return;
    visit(tree, 'element', (node: Element) => {
      for (const attr of ['href', 'src'] as const) {
        const val = node.properties[attr];
        if (typeof val === 'string' && val.startsWith('/')) {
          node.properties[attr] = `${basePath}${val}`;
        }
      }
    });
  };
}

function createMarkdownProcessor(basePath: string) {
  return unified()
    .use(remarkParse)
    .use(remarkFrontmatter, ['yaml'])
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeBasePath(basePath))
    .use(rehypeQuotes)
    .use(rehypeStringify, { allowDangerousHtml: true });
}

async function renderMarkdown(
  content: string,
  basePath: string,
): Promise<string> {
  const processor = createMarkdownProcessor(basePath);
  const result = await processor.process(content);
  return String(result);
}

function extractFrontmatterRaw(content: string): {
  frontmatterRaw: string;
  body: string;
} {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(content);
  if (!match?.[1] || match[2] === undefined) {
    return { frontmatterRaw: '', body: content };
  }
  return { frontmatterRaw: match[1], body: match[2] };
}

// ---------------------------------------------------------------------------
// Blog post loading
// ---------------------------------------------------------------------------

export async function loadBlogPost(
  filePath: string,
  slugIndex: SlugIndex,
  basePath: string,
): Promise<BlogPost> {
  const raw = await readFile(filePath, 'utf-8');
  const { frontmatterRaw, body } = extractFrontmatterRaw(raw);
  const frontmatter = parseBlogFrontmatter(frontmatterRaw, filePath);

  const slug = basename(filePath, extname(filePath));
  const rawSlugs = extractShortcodes(body);
  const referencedPhotos = resolveShortcodes(rawSlugs, slugIndex, filePath);
  const renderedContent = await renderMarkdown(raw, basePath);

  return {
    slug,
    frontmatter,
    content: body,
    excerpt: excerpt(body),
    renderedContent,
    referencedPhotos,
  };
}

export async function loadAllBlogPosts(
  postsDir: string,
  slugIndex: SlugIndex,
  basePath: string,
): Promise<BlogPost[]> {
  let entries: string[];
  try {
    const dirEntries = await readdir(postsDir);
    entries = dirEntries
      .filter((f) => extname(f).toLowerCase() === '.md')
      .sort();
  } catch {
    return [];
  }

  const posts: BlogPost[] = [];
  for (const entry of entries) {
    const filePath = resolve(postsDir, entry);
    const post = await loadBlogPost(filePath, slugIndex, basePath);
    posts.push(post);
  }

  // Sort by date descending (newest first)
  posts.sort(
    (a, b) => b.frontmatter.date.getTime() - a.frontmatter.date.getTime(),
  );

  return posts;
}

// ---------------------------------------------------------------------------
// Page loading
// ---------------------------------------------------------------------------

export async function loadPage(
  filePath: string,
  slugIndex: SlugIndex,
  basePath: string,
): Promise<Page> {
  const raw = await readFile(filePath, 'utf-8');
  const { frontmatterRaw, body } = extractFrontmatterRaw(raw);
  const frontmatter = parsePageFrontmatter(frontmatterRaw, filePath);
  resolveShortcodes(extractShortcodes(body), slugIndex, filePath);
  const slug = basename(filePath, extname(filePath));
  const renderedContent = await renderMarkdown(raw, basePath);

  return {
    slug,
    frontmatter,
    content: body,
    renderedContent,
  };
}

export async function loadAllPages(
  pagesDir: string,
  slugIndex: SlugIndex,
  basePath: string,
): Promise<Page[]> {
  let entries: string[];
  try {
    const dirEntries = await readdir(pagesDir);
    entries = dirEntries
      .filter((f) => extname(f).toLowerCase() === '.md')
      // Exclude index.md — it's used for homepage content, not a standalone page
      .filter((f) => basename(f, extname(f)) !== 'index')
      .sort();
  } catch {
    return [];
  }

  const pages: Page[] = [];
  for (const entry of entries) {
    const filePath = resolve(pagesDir, entry);
    const page = await loadPage(filePath, slugIndex, basePath);
    pages.push(page);
  }

  return pages;
}

/**
 * Load a Markdown file that may be missing, with its shortcodes checked.
 * Returns the rendered HTML string, or undefined if the file doesn't exist.
 */
async function loadOptionalText(
  filePath: string,
  slugIndex: SlugIndex,
  basePath: string,
): Promise<string | undefined> {
  let raw: string;
  try {
    raw = await readFile(filePath, 'utf-8');
  } catch {
    return undefined;
  }
  const { body } = extractFrontmatterRaw(raw);
  resolveShortcodes(extractShortcodes(body), slugIndex, filePath);
  return renderMarkdown(raw, basePath);
}

/** Load optional homepage content from content/pages/index.md. */
export async function loadHomepageContent(
  pagesDir: string,
  slugIndex: SlugIndex,
  basePath: string,
): Promise<string | undefined> {
  return loadOptionalText(resolve(pagesDir, 'index.md'), slugIndex, basePath);
}

/**
 * Load optional gallery content from content/photos/<slug>/index.md, or the
 * gallery overview's from content/photos/index.md.
 */
export async function loadGalleryContent(
  galleryDir: string,
  slugIndex: SlugIndex,
  basePath: string,
): Promise<string | undefined> {
  return loadOptionalText(resolve(galleryDir, 'index.md'), slugIndex, basePath);
}

import type { Nodes } from 'mdast';
import remarkParse from 'remark-parse';
import { unified } from 'unified';

/** Words of a post the feed shows when it has no summary. */
const EXCERPT_WORDS = 50;

const PHOTO_SHORTCODE = /\{\{<\s*photo\s+"[^"]+"\s*>\}\}/gu;

/** Containers of blocks, whose texts would otherwise run together. */
const BLOCK_CONTAINERS: readonly Nodes['type'][] = [
  'root',
  'blockquote',
  'list',
  'listItem',
];

const parser = unified().use(remarkParse);

/** The first `count` words, with an ellipsis if there are more. */
export function truncateWords(text: string, count: number): string {
  const words = text.split(/\s+/u);
  return words.length <= count ? text : `${words.slice(0, count).join(' ')}…`;
}

function plainText(node: Nodes): string {
  switch (node.type) {
    case 'text':
      return node.value.replace(PHOTO_SHORTCODE, ' ');
    // As written: a shortcode in code is an example, on the page too
    case 'inlineCode':
    case 'code':
      return node.value;
    case 'image':
    case 'imageReference':
      return node.alt ?? '';
    case 'break':
      return ' ';
    default:
      // HTML tags, comments and link definitions have no text to show
      if (!('children' in node)) return '';
      return node.children
        .map(plainText)
        .join(BLOCK_CONTAINERS.includes(node.type) ? ' ' : '');
  }
}

/**
 * The beginning of a post as plain text, for the feed (obscura-tfa5).
 * `markdown` is the post without its frontmatter.
 */
export function excerpt(markdown: string): string {
  const text = plainText(parser.parse(markdown)).replace(/\s+/gu, ' ').trim();
  return truncateWords(text, EXCERPT_WORDS);
}

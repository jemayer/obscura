import type { Element, ElementContent, Root } from 'hast';
import { visit } from 'unist-util-visit';

/**
 * Marks the parts of a Markdown quote, so that a theme can style them
 * (obscura-42ds):
 *
 *     > „I find it strange …“ — Saul Leiter
 *
 *     <span class="quote-text">„I find it strange …“</span>
 *     <span class="quote-dash"> — </span>
 *     <span class="quote-source">Saul Leiter</span>
 *
 * The text itself stays as it is, so nothing changes in a theme that doesn't
 * use the classes. A source counts only after a closing quotation mark: a
 * dash elsewhere is part of the text.
 */

/** A longer text after the dash goes on telling something, it names nobody. */
const MAX_SOURCE_LENGTH = 140;

const CLOSING_QUOTE = /["'“”‘’«»‹›][.,]?\s*$/u;
/** An em dash may touch the name, a shorter one could be a hyphen. */
const DASH = /\s*(?:—\s*|[–-]\s+)/gu;
const PHOTO_SHORTCODE = /\{\{<\s*photo\s/u;

type Node = ElementContent | Root;

function textOf(node: Node): string {
  if (node.type === 'text') return node.value;
  return 'children' in node
    ? node.children.map((child) => textOf(child as Node)).join('')
    : '';
}

function isElement(node: Node, tagName: string): node is Element {
  return node.type === 'element' && node.tagName === tagName;
}

function isBlank(node: ElementContent): boolean {
  return (
    isElement(node, 'br') || (node.type === 'text' && node.value.trim() === '')
  );
}

function span(className: string, children: ElementContent[]): Element {
  return {
    type: 'element',
    tagName: 'span',
    properties: { className: [className] },
    children,
  };
}

function text(value: string): ElementContent[] {
  return value === '' ? [] : [{ type: 'text', value }];
}

interface SplitQuote {
  readonly quote: ElementContent[];
  readonly lineBreak: ElementContent[];
  readonly dash: ElementContent[];
  readonly source: ElementContent[];
}

/** `before` is the text of the paragraphs above this one. */
function splitSource(
  children: readonly ElementContent[],
  before: string,
): SplitQuote | undefined {
  for (let i = children.length - 1; i >= 0; i--) {
    const node = children[i];
    // HTML tags after the dash may close one that was opened in the quote
    if (node === undefined || node.type === 'raw') return undefined;
    if (node.type !== 'text') continue;

    for (const match of [...node.value.matchAll(DASH)].reverse()) {
      const head = node.value.slice(0, match.index);
      const quote = [...children.slice(0, i), ...text(head)];
      if (!CLOSING_QUOTE.test(before + quote.map(textOf).join(''))) continue;

      const source = [
        ...text(node.value.slice(match.index + match[0].length).trimEnd()),
        ...children.slice(i + 1),
      ];
      const length = source.map(textOf).join('').trim().length;
      if (length === 0 || length > MAX_SOURCE_LENGTH) return undefined;

      // A line break before the dash stands between the two: recovery would
      // lose it at the edge of a <span>
      const lineBreak: ElementContent[] = [];
      for (let last = quote.at(-1); last && isBlank(last); last = quote.at(-1))
        lineBreak.unshift(...quote.splice(-1));
      return { quote, lineBreak, dash: text(match[0]), source };
    }
  }
  return undefined;
}

export function rehypeQuotes() {
  return (tree: Root): void => {
    visit(tree, 'element', (blockquote) => {
      if (!isElement(blockquote, 'blockquote')) return;
      const paragraphs = blockquote.children.filter((node) =>
        isElement(node, 'p'),
      );
      const last = blockquote.children
        .filter((node) => node.type === 'element')
        .at(-1);

      let before = '';
      for (const paragraph of paragraphs) {
        const { children } = paragraph;
        const content = textOf(paragraph);
        const split =
          paragraph === last ? splitSource(children, before) : undefined;
        if (split) {
          paragraph.children = [
            ...(split.quote.length > 0
              ? [span('quote-text', split.quote)]
              : []),
            ...split.lineBreak,
            span('quote-dash', split.dash),
            span('quote-source', split.source),
          ];
        } else if (
          !PHOTO_SHORTCODE.test(content) &&
          !children.some((node) => isElement(node, 'img'))
        ) {
          // A photo becomes a block of its own, which no <span> may hold
          paragraph.children = [span('quote-text', children)];
        }
        before += content;
      }
    });
  };
}

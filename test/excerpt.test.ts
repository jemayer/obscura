import { describe, expect, it } from 'vitest';
import { excerpt } from '../src/excerpt.js';

// What the feed shows of a post without a summary (obscura-tfa5).

describe('excerpt', () => {
  it('keeps the words and drops the Markdown around them', () => {
    expect(
      excerpt(
        '## On the road\n\nI drove to **Lawrence** with [my *new* camera](https://example.com).\nIt rained.\n\n- one\n- two\n\n> A quote\n',
      ),
    ).toBe(
      'On the road I drove to Lawrence with my new camera. It rained. one two A quote',
    );
  });

  it('leaves out photo shortcodes, in a paragraph of their own or not', () => {
    expect(
      excerpt(
        'Before.\n\n{{< photo "usa/l1004811" >}}\n\nLook {{<photo "usa/a_b_c">}} here.\n',
      ),
    ).toBe('Before. Look here.');
    expect(excerpt('{{< photo "usa/l1004811" >}}\n')).toBe('');
  });

  it('keeps shortcode examples in inline and fenced code', () => {
    expect(
      excerpt(
        'Write `{{< photo "usa/one" >}}` like this:\n\n```md\n{{< photo "usa/two" >}}\n```\n\n{{< photo "usa/three" >}}\n',
      ),
    ).toBe('Write {{< photo "usa/one" >}} like this: {{< photo "usa/two" >}}');
  });

  it('shows the description of an image and no HTML tags', () => {
    expect(
      excerpt(
        '![A red barn](/barn.jpg)\n\n<!-- note to self -->\n\nHello <em>you</em>  \nand &amp; me\n',
      ),
    ).toBe('A red barn Hello you and & me');
  });

  it('stops after 50 words', () => {
    const words = Array.from({ length: 51 }, (_, i) => `w${String(i + 1)}`);
    expect(excerpt(words.slice(0, 50).join(' '))).toBe(
      words.slice(0, 50).join(' '),
    );
    expect(excerpt(words.join(' '))).toBe(`${words.slice(0, 50).join(' ')}…`);
  });
});

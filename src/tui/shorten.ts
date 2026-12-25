/**
 * `text` in at most `width` characters, cut in the middle with "…". For file
 * names: what tells photos apart (a number, the extension) is usually at the
 * end, which cutting at the end would drop.
 */
export function shortenMiddle(text: string, width: number): string {
  const chars = Array.from(text);
  if (chars.length <= width) return text;
  if (width <= 0) return '';
  const room = width - 1;
  // The end gets the larger share: that is where the number is
  const head = Math.floor(room * 0.45);
  const tail = room - head;
  return `${chars.slice(0, head).join('')}…${tail > 0 ? chars.slice(-tail).join('') : ''}`;
}

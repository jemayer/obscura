/** Raw key sequences for driving Ink components in tests. */
export const KEYS = {
  tab: '\t',
  shiftTab: '\x1b[Z',
  enter: '\r',
  escape: '\x1b',
  backspace: '\x7f',
  delete: '\x1b[3~',
  up: '\x1b[A',
  down: '\x1b[B',
  right: '\x1b[C',
  left: '\x1b[D',
  pageUp: '\x1b[5~',
  pageDown: '\x1b[6~',
  ctrlC: '\x03',
} as const;

/** Lets React and Ink settle after input. */
export function settle(ms = 30): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface TypingStdin {
  write(data: string): void;
  /** Frames written so far, where the harness counts them (renderSized). */
  framesWritten?: () => number;
}

/** Keys that move the focus: the next key belongs to the new focus. */
const FOCUS_KEYS: ReadonlySet<string> = new Set([
  KEYS.tab,
  KEYS.shiftTab,
  KEYS.enter,
  KEYS.escape,
]);

/** Waits until `done` holds, checking every few ms, for at most `ms`. */
async function until(done: () => boolean, ms: number): Promise<void> {
  const end = Date.now() + ms;
  while (!done() && Date.now() < end) await settle(5);
}

/**
 * Sends each item as its own key press, settling in between. After a key
 * that moves the focus, waits for the app to draw its next frame first, so
 * the following keys don't reach the field or list that had the focus
 * before (a fixed pause wasn't enough on slow CI machines, obscura-rxp0).
 */
export async function press(
  stdin: TypingStdin,
  ...keys: readonly string[]
): Promise<void> {
  for (const k of keys) {
    const before = stdin.framesWritten?.();
    stdin.write(k);
    if (before !== undefined && FOCUS_KEYS.has(k)) {
      await until(() => (stdin.framesWritten?.() ?? 0) > before, 1000);
    }
    await settle();
  }
}

export async function type(stdin: TypingStdin, text: string): Promise<void> {
  await press(stdin, ...Array.from(text));
}

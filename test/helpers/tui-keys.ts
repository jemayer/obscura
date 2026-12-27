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
}

/** Sends each item as its own key press, settling in between. */
export async function press(
  stdin: TypingStdin,
  ...keys: readonly string[]
): Promise<void> {
  for (const k of keys) {
    stdin.write(k);
    await settle();
  }
}

/** Types text one character at a time. */
export async function type(stdin: TypingStdin, text: string): Promise<void> {
  await press(stdin, ...Array.from(text));
}

/**
 * What the terminal can do: full-screen editor or step-by-step prompts, and
 * which kind of photo preview (ADR-021).
 */

export type UiMode = 'none' | 'plain' | 'full';
export type PreviewKind = 'kitty' | 'iterm' | 'truecolor' | '256' | 'none';

export const PREVIEW_KINDS: readonly PreviewKind[] = [
  'kitty',
  'iterm',
  'truecolor',
  '256',
  'none',
];

export interface TerminalInfo {
  readonly isTTY: boolean;
  readonly columns: number;
  readonly rows: number;
  readonly env: Readonly<Record<string, string | undefined>>;
}

/** Smallest terminal the full-screen editor draws in. */
export const MIN_COLUMNS = 80;
export const MIN_ROWS = 24;

/** Cell height ÷ width when the terminal doesn't say. */
export const DEFAULT_CELL_RATIO = 2;

/**
 * The live Ink build view needs a terminal that can move the cursor; CI logs,
 * pipes and dumb terminals get the plain lines.
 */
export function showsLiveProgress(t: TerminalInfo): boolean {
  return t.isTTY && t.env['CI'] === undefined && t.env['TERM'] !== 'dumb';
}

export function detectUiMode(t: TerminalInfo, plain: boolean): UiMode {
  if (!t.isTTY) return 'none';
  if (plain || t.env['TERM'] === 'dumb') return 'plain';
  if (t.columns < MIN_COLUMNS || t.rows < MIN_ROWS) return 'plain';
  return 'full';
}

/**
 * Real-image protocols only for terminals known to support them; anything
 * unknown gets coloured half blocks.
 */
export function detectPreview(
  t: TerminalInfo,
  override?: PreviewKind,
): PreviewKind {
  if (!t.isTTY) return 'none';
  if (override !== undefined) return override;
  const { env } = t;
  if (env['NO_COLOR'] !== undefined && env['NO_COLOR'] !== '') return 'none';
  const term = env['TERM'] ?? '';
  const program = env['TERM_PROGRAM'] ?? '';
  if (term === 'dumb') return 'none';
  if (program === 'ghostty' || term === 'xterm-ghostty') return 'kitty';
  if (term === 'xterm-kitty') return 'kitty';
  if (program === 'iTerm.app' || program === 'WezTerm') return 'iterm';
  const colorterm = env['COLORTERM'] ?? '';
  if (colorterm === 'truecolor' || colorterm === '24bit') return 'truecolor';
  return '256';
}

const ESC = '\x1b';

/** Parses the reply to `CSI 16 t`: `CSI 6 ; height ; width t`. */
export function parseCellSizeReply(
  reply: string,
): { readonly width: number; readonly height: number } | undefined {
  const match = new RegExp(`${ESC}\\[6;(\\d+);(\\d+)t`, 'u').exec(reply);
  if (!match) return undefined;
  const height = Number(match[1]);
  const width = Number(match[2]);
  if (height <= 0 || width <= 0) return undefined;
  return { width, height };
}

export interface CellQueryInput {
  readonly isTTY?: boolean;
  readonly isRaw?: boolean;
  setRawMode(mode: boolean): unknown;
  on(event: 'data', listener: (data: Buffer) => void): unknown;
  off(event: 'data', listener: (data: Buffer) => void): unknown;
  resume(): unknown;
  pause(): unknown;
}

export interface CellQueryOutput {
  write(data: string): unknown;
}

/**
 * Asks the terminal for its cell size in pixels and returns height ÷ width,
 * or `DEFAULT_CELL_RATIO` if no answer arrives in time. Run it before Ink
 * takes over stdin.
 */
export function queryCellRatio(
  input: CellQueryInput,
  output: CellQueryOutput,
  timeoutMs = 150,
): Promise<number> {
  return new Promise((resolvePromise) => {
    const wasRaw = input.isRaw === true;
    let received = '';
    const finish = (ratio: number): void => {
      clearTimeout(timer);
      input.off('data', onData);
      input.setRawMode(wasRaw);
      input.pause();
      resolvePromise(ratio);
    };
    const onData = (data: Buffer): void => {
      received += data.toString('utf8');
      const size = parseCellSizeReply(received);
      if (size) finish(size.height / size.width);
    };
    const timer = setTimeout(() => {
      finish(DEFAULT_CELL_RATIO);
    }, timeoutMs);
    input.setRawMode(true);
    input.on('data', onData);
    input.resume();
    output.write('\x1b[16t');
  });
}

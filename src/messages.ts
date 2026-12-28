import { sep } from 'node:path';

/**
 * Build messages as data. A message says what kind it is and what it says;
 * `renderMessage` decides how it looks and `MessageLayout` where the empty
 * lines go, so every command shows messages the same way (CONTRIBUTING.md,
 * "Build Output").
 */

export type MessageKind = 'warning' | 'notice' | 'status' | 'error';

export interface Message {
  readonly kind: MessageKind;
  /** The first line, without a symbol. */
  readonly text: string;
  /** The following lines, without their indent. */
  readonly details?: readonly string[];
}

/** An error whose message goes on with details, shown on their own lines. */
export class ErrorWithDetails extends Error {
  readonly details: readonly string[];

  constructor(
    message: string,
    details: readonly string[],
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'ErrorWithDetails';
    this.details = details;
  }
}

/**
 * The text with absolute paths below the project folder shortened to paths
 * from it (site/content/…), the way every message shows them. Commands run
 * in the project folder, hence the default. Errors, system errors included,
 * go through here when they are shown, so code that throws can use the path
 * it has (obscura-nby3).
 */
export function projectPaths(
  text: string,
  projectDir: string = process.cwd(),
): string {
  if (projectDir.endsWith(sep)) return text; // the root folder
  const root = `${projectDir}${sep}`.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
  // Not in the middle of a longer path or a URL
  return text.replace(
    new RegExp(`(?<![\\p{L}\\p{N}._~/\\\\-])${root}`, 'gu'),
    '',
  );
}

/** What an error says, with paths from the project folder. */
export function errorText(error: unknown, projectDir?: string): string {
  return projectPaths(
    error instanceof Error ? error.message : String(error),
    projectDir,
  );
}

const SYMBOLS: Readonly<Record<MessageKind, string>> = {
  warning: '\u26A0 ',
  notice: 'ℹ ',
  status: '→ ',
  error: '✗ ',
};

/** The symbol of its kind before the text, each detail indented two spaces. */
export function renderMessage(message: Message): string {
  return [
    `${SYMBOLS[message.kind]}${message.text}`,
    ...(message.details ?? []).map((line) => `  ${line}`),
  ].join('\n');
}

/** One line to print; an empty line has the text ''. */
export interface LayoutLine {
  readonly text: string;
  readonly kind: MessageKind;
}

/**
 * Where the empty lines go: a warning stands as a block, with one empty line
 * before and after; an error gets one before (it is the last thing shown);
 * consecutive notices get one empty line before the first; status lines get
 * none; never two empty lines in a row.
 */
export class MessageLayout {
  private afterBlank: boolean;
  private previous: MessageKind | undefined;

  constructor(afterBlank = false) {
    this.afterBlank = afterBlank;
  }

  /** The lines for `message`, with the empty lines it needs around it. */
  lines(message: Message): readonly LayoutLine[] {
    const { kind } = message;
    const out: LayoutLine[] = [];
    const spaced =
      kind === 'warning' ||
      kind === 'error' ||
      (kind === 'notice' && this.previous !== 'notice');
    if (spaced) {
      out.push(...this.gap(kind));
    }
    out.push({ text: renderMessage(message), kind });
    this.afterBlank = false;
    if (kind === 'warning') {
      out.push({ text: '', kind });
      this.afterBlank = true;
    }
    this.previous = kind;
    return out;
  }

  /** One empty line before what follows, unless the last line was empty. */
  gap(kind: MessageKind = 'status'): readonly LayoutLine[] {
    if (this.afterBlank) return [];
    this.afterBlank = true;
    return [{ text: '', kind }];
  }

  /** Record a line printed outside the layout (a header, a summary). */
  other(text: string): void {
    this.afterBlank = text === '' || text.endsWith('\n');
    this.previous = undefined;
  }
}

/**
 * A value from a YAML file as a warning quotes it: strings as written,
 * numbers and booleans as text, an empty value as "".
 */
export function valueText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return JSON.stringify(value);
}

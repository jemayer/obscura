import { parse as parseYaml, YAMLParseError } from 'yaml';
import { ErrorWithDetails } from './messages.js';

/** Why a file can't be read, and where if the YAML parser knows. */
export interface FileProblem {
  readonly line?: number;
  readonly reason: string;
}

export function fileProblem(error: unknown): FileProblem {
  if (!(error instanceof Error)) return { reason: 'unknown error' };
  // The parser's message goes on with the position and an excerpt
  const [firstLine = ''] = error.message.split('\n');
  if (!(error instanceof YAMLParseError)) return { reason: firstLine };
  const line = error.linePos?.[0].line;
  return {
    reason: firstLine.replace(/ at line \d+, column \d+:$/u, ''),
    ...(line === undefined ? {} : { line }),
  };
}

/** A problem on one line: path, line and reason. */
export function describeProblem(
  path: string,
  { line, reason }: FileProblem,
): string {
  return line === undefined
    ? `${path}: ${reason}`
    : `${path}, line ${String(line)}: ${reason}`;
}

/**
 * Parses YAML from a file. An error names the file as `path` and the line in
 * it; `linesBefore` counts the lines of the file above `content`, such as the
 * `---` above frontmatter.
 */
export function parseYamlFile(
  content: string,
  path: string,
  linesBefore = 0,
): unknown {
  try {
    return parseYaml(content) as unknown;
  } catch (error: unknown) {
    const { line, reason } = fileProblem(error);
    const problem =
      line === undefined ? { reason } : { reason, line: line + linesBefore };
    // `title: Berlin: Mitte`, by far the most common mistake
    const colon =
      error instanceof YAMLParseError && error.code === 'BLOCK_AS_IMPLICIT_KEY';
    throw new ErrorWithDetails(
      describeProblem(path, problem),
      colon
        ? ['Put a text with a colon in double quotes: title: "Berlin: Mitte"']
        : [],
      { cause: error },
    );
  }
}

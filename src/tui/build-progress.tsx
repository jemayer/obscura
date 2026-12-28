import { Box, Static, Text, render } from 'ink';
import { ProgressBar, Spinner } from '@inkjs/ui';
import type { BuildEvent, BuildReporter, BuildStage } from '../build-events.js';
import type { BuildResult } from '../build.js';
import { prunedImagesMessage } from '../image-prune.js';
import {
  createPlainReporter,
  resultMessages,
  summaryLine,
} from '../reporters/plain.js';
import { terminalOutput } from '../terminal/output.js';
import { MessageLayout, type LayoutLine } from '../messages.js';

export interface BuildProgressProps {
  readonly events: readonly BuildEvent[];
  readonly result?: BuildResult;
  readonly clean: boolean;
  readonly projectDir: string;
  /** List every photo with incomplete EXIF data (`--with-warnings`). */
  readonly withWarnings?: boolean;
}

interface LogLine {
  readonly key: string;
  readonly text: string;
  readonly tone: 'info' | 'warn' | 'error' | 'done' | 'stage';
}

/** Stages that started but haven't ended yet. */
function runningStages(events: readonly BuildEvent[]): readonly BuildStage[] {
  const running: BuildStage[] = [];
  for (const event of events) {
    if (event.type === 'stage-start') running.push(event.stage);
    if (event.type === 'stage-end') {
      running.splice(running.indexOf(event.stage), 1);
    }
  }
  return running;
}

/** Everything that stays on screen, in the order it happened. */
function logLines(
  events: readonly BuildEvent[],
  result: BuildResult | undefined,
  projectDir: string,
  withWarnings: boolean,
): readonly LogLine[] {
  const relative = (text: string): string =>
    text.split(`${projectDir}/`).join('');
  const lines: LogLine[] = [];
  const add = (text: string, tone: LogLine['tone']): void => {
    lines.push({ key: String(lines.length), text: relative(text), tone });
  };
  // The shared layout decides the empty lines; shown as ' ' so Ink keeps them
  const layout = new MessageLayout();
  const place = (laidOut: readonly LayoutLine[]): void => {
    for (const line of laidOut) {
      const tone =
        line.kind === 'warning'
          ? 'warn'
          : line.kind === 'error'
            ? 'error'
            : 'info';
      add(line.text === '' ? ' ' : line.text, tone);
    }
  };
  const other = (text: string, tone: LogLine['tone']): void => {
    add(text, tone);
    layout.other(text);
  };
  for (const event of events) {
    if (event.type === 'stage-end') {
      other(`${event.stage.padEnd(10)} ${String(event.durationMs)}ms`, 'stage');
    }
    if (event.type === 'message') place(layout.lines(event.message));
    if (event.type === 'pruned') {
      const pruned = prunedImagesMessage(event.files);
      if (pruned) place(layout.lines(pruned));
    }
  }
  if (result) {
    for (const message of resultMessages(result, {
      withWarnings,
      projectDir,
    })) {
      place(layout.lines(message));
    }
    place(layout.gap());
    other(summaryLine(result), 'done');
  }
  return lines;
}

/** Live view of a running build: one line per stage, photo progress, log. */
export function BuildProgress({
  events,
  result,
  clean,
  projectDir,
  withWarnings = false,
}: BuildProgressProps): React.JSX.Element {
  const running = runningStages(events);
  const lastPhoto = events
    .flatMap((e) => (e.type === 'photo' ? [e] : []))
    .at(-1);
  const imagesRunning = running.includes('images');
  const lines = logLines(events, result, projectDir, withWarnings);

  return (
    <Box flexDirection="column">
      <Static
        items={[{ key: 'title', text: '', tone: 'info' as const }, ...lines]}
      >
        {(line) =>
          line.key === 'title' ? (
            <Text key="title" bold>
              {clean ? 'Obscura — clean build' : 'Obscura — building site'}
            </Text>
          ) : line.tone === 'stage' ? (
            <Text key={line.key}>
              <Text color="green">✓</Text> {line.text}
            </Text>
          ) : (
            <Text
              key={line.key}
              {...(line.tone === 'warn' ? { color: 'yellow', bold: true } : {})}
              {...(line.tone === 'error' ? { color: 'red', bold: true } : {})}
              {...(line.tone === 'done' ? { color: 'green' } : {})}
            >
              {line.text}
            </Text>
          )
        }
      </Static>
      {running.map((stage) => (
        <Spinner key={stage} label={stage} />
      ))}
      {imagesRunning && lastPhoto ? (
        <Box gap={1}>
          <Box width={30}>
            <ProgressBar value={(lastPhoto.index / lastPhoto.total) * 100} />
          </Box>
          <Text>
            {String(lastPhoto.index)}/{String(lastPhoto.total)}
          </Text>
          <Text dimColor wrap="truncate">
            {lastPhoto.slug}
          </Text>
        </Box>
      ) : null}
    </Box>
  );
}

/**
 * Reporter that draws `BuildProgress` in the normal screen buffer, so the
 * log and summary stay in the scrollback. `finish`/`fail` resolve once Ink
 * has unmounted, so another Ink app can take the terminal next.
 */
export function createLiveReporter(
  projectDir: string,
  options: { readonly withWarnings?: boolean } = {},
): BuildReporter {
  const events: BuildEvent[] = [];
  let clean = false;
  let instance: ReturnType<typeof render> | undefined;

  const draw = (result?: BuildResult): void => {
    const tree = (
      <BuildProgress
        events={[...events]}
        clean={clean}
        projectDir={projectDir}
        withWarnings={options.withWarnings === true}
        {...(result ? { result } : {})}
      />
    );
    if (instance) instance.rerender(tree);
    else instance = render(tree, { patchConsole: false });
  };

  const close = async (): Promise<void> => {
    if (!instance) return;
    instance.unmount();
    await instance.waitUntilExit();
    instance = undefined;
  };

  return {
    start: (isClean) => {
      clean = isClean;
      draw();
    },
    onEvent: (event) => {
      events.push(event);
      draw();
    },
    finish: async (result) => {
      draw(result);
      await close();
    },
    fail: async (error) => {
      await close();
      await createPlainReporter(terminalOutput, { projectDir }).fail(error);
    },
  };
}

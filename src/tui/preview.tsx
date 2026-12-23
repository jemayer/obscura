import { useEffect, useState } from 'react';
import { Box, Text } from 'ink';
import type { PreviewKind } from '../terminal/capabilities.js';
import {
  fitImage,
  halfBlockLines,
  itermImage,
  kittyDelete,
  kittyPlaceholderLines,
  kittyTransmit,
  loadPreviewImage,
  type CellBox,
} from '../terminal/image.js';

export interface PreviewProps {
  readonly photoPath: string;
  readonly kind: PreviewKind;
  /** Space for the picture, in cells. */
  readonly box: CellBox;
  readonly cellRatio: number;
  /** Kitty image id; unique per photo, fits in 24 bits. */
  readonly imageId: number;
  /** Screen position (0-based) of the box's top-left cell; needed for iTerm2. */
  readonly origin?: { readonly x: number; readonly y: number };
  /** Writes escape sequences straight to the terminal, outside Ink. */
  readonly writeRaw: (data: string) => void;
}

type PreviewState =
  | { readonly status: 'loading' }
  | { readonly status: 'error' }
  | { readonly status: 'lines'; readonly lines: readonly string[] }
  | {
      readonly status: 'iterm';
      readonly png: Buffer;
      readonly fitted: CellBox;
    };

/**
 * The photo in the terminal: Kitty placeholders, an iTerm2 image drawn over
 * a reserved box, or coloured half blocks. A photo that can't be read shows
 * "no preview"; the editor stays usable.
 */
export function Preview({
  photoPath,
  kind,
  box,
  cellRatio,
  imageId,
  origin,
  writeRaw,
}: PreviewProps): React.JSX.Element {
  const [state, setState] = useState<PreviewState>({ status: 'loading' });

  useEffect(() => {
    if (kind === 'none') return;
    let live = true;
    setState({ status: 'loading' });
    const load = async (): Promise<PreviewState> => {
      if (kind === 'truecolor' || kind === '256') {
        const size = await loadPreviewImage(photoPath, 64);
        const fitted = fitImage(size.width, size.height, box, cellRatio);
        return {
          status: 'lines',
          lines: await halfBlockLines(photoPath, fitted, kind),
        };
      }
      const image = await loadPreviewImage(photoPath);
      const fitted = fitImage(image.width, image.height, box, cellRatio);
      if (kind === 'kitty') {
        if (live) writeRaw(kittyTransmit(image.png, imageId, fitted));
        return {
          status: 'lines',
          lines: kittyPlaceholderLines(imageId, fitted),
        };
      }
      return { status: 'iterm', png: image.png, fitted };
    };
    load().then(
      (next) => {
        if (live) setState(next);
      },
      () => {
        if (live) setState({ status: 'error' });
      },
    );
    return () => {
      live = false;
      if (kind === 'kitty') writeRaw(kittyDelete(imageId));
    };
  }, [photoPath, kind, box.cols, box.rows, cellRatio, imageId, writeRaw]);

  // iTerm2 images are drawn over the reserved box after Ink has drawn.
  useEffect(() => {
    if (state.status !== 'iterm' || !origin) return;
    const timer = setTimeout(() => {
      writeRaw(
        `\x1b7\x1b[${String(origin.y + 1)};${String(origin.x + 1)}H` +
          itermImage(state.png, state.fitted) +
          '\x1b8',
      );
    }, 30);
    return () => {
      clearTimeout(timer);
    };
  });

  let content: React.JSX.Element;
  if (kind === 'none') content = <Text dimColor>preview off</Text>;
  else if (state.status === 'loading') content = <Text dimColor>loading…</Text>;
  else if (state.status === 'error') content = <Text dimColor>no preview</Text>;
  else if (state.status === 'iterm') {
    content = <Box width={state.fitted.cols} height={state.fitted.rows} />;
  } else {
    content = (
      <Box flexDirection="column">
        {state.lines.map((line, i) => (
          <Text key={String(i)}>{line}</Text>
        ))}
      </Box>
    );
  }

  return (
    <Box
      width={box.cols}
      height={box.rows}
      // iTerm2 images are placed at `origin`, so keep that one top-left.
      justifyContent={state.status === 'iterm' ? 'flex-start' : 'center'}
      alignItems={state.status === 'iterm' ? 'flex-start' : 'center'}
      flexShrink={0}
    >
      {content}
    </Box>
  );
}

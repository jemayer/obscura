import { describe, expect, it } from 'vitest';
import { Text } from 'ink';
import { render } from 'ink-testing-library';

describe('Ink tooling', () => {
  it('renders a component to a text frame', () => {
    const { lastFrame } = render(<Text>obscura</Text>);
    expect(lastFrame()).toBe('obscura');
  });
});

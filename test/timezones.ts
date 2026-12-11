import { afterEach } from 'vitest';

/**
 * Build-machine timezones to run date tests in: UTC, far west, and far east
 * of UTC (Auckland is +12/+13, so a midnight shift would cross the date line).
 * Content dates must render identically in all of them (ADR-017).
 */
export const TIMEZONES = [
  'UTC',
  'Europe/Berlin',
  'America/Los_Angeles',
  'Pacific/Auckland',
] as const;

const originalTz = process.env['TZ'];

/** Restore the process timezone after every test in the calling file. */
export function restoreTimezoneAfterEach(): void {
  afterEach(() => {
    if (originalTz === undefined) delete process.env['TZ'];
    else process.env['TZ'] = originalTz;
  });
}

/** Switch the process timezone; Node applies it to Date immediately. */
export function useTimezone(tz: string): void {
  process.env['TZ'] = tz;
}

import { expect, test, describe } from 'vitest';
import { STYLES, TUNES, score } from './cases';

describe.each(STYLES.slice(5, 9))('%s', (_, style) => {
  test.each(TUNES)('%s', (_n, tune, key) => {
    const { got, right, text } = score(tune, style);
    expect.soft(got.notes.length, text).toBe(tune.length);
    expect(right / tune.length, text).toBeGreaterThanOrEqual(0.9);
    expect(got.key).toBe(key);
  });
});


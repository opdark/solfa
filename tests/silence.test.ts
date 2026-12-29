import { expect, test } from 'vitest';
import { transcribe } from '../src/audio/transcribe';

test('silence and room noise give no notes', () => {
  const quiet = new Float32Array(44100 * 4).map(() => (Math.random() - 0.5) * 0.01);
  expect(transcribe(quiet, 44100, 90, 1, 4).notes).toEqual([]);
  expect(transcribe(new Float32Array(44100), 44100, 90, 0, 4).notes).toEqual([]);
});

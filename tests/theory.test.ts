import { expect, test } from 'vitest';
import { findKey, keyName, moveByStep, octaveShift, pitchOf } from '../src/music/theory';

test('notes in G sit where the design puts them', () => {
  expect([67, 69, 71, 72, 74, 76, 78].map((m) => pitchOf(m, 7)).map((p) => [p.name, p.step, p.letterName])).toEqual([
    ['Do', 2, 'G'], ['Re', 3, 'A'], ['Mi', 4, 'B'], ['Fa', 5, 'C'], ['Sol', 6, 'D'], ['La', 7, 'E'], ['Ti', 8, 'F♯']]);
});
test('every key spells its own scale without extra accidentals', () => {
  for (let key = 0; key < 12; key++) {
    const scale = [0, 2, 4, 5, 7, 9, 11, 12].map((s) => pitchOf(60 + key + s, key));
    scale.forEach((p, i) => i && expect(p.step - scale[i - 1].step).toBe(1));
    expect(scale[0].letterName).toBe(keyName(key));
  }
});
test('notes outside the scale get their own names', () => {
  expect(pitchOf(73, 7)).toMatchObject({ name: 'Fi', letterName: 'C♯' });
  expect(pitchOf(77, 7)).toMatchObject({ name: 'Te', letterName: 'F', accidental: 0 });
});
test('higher and lower follow the scale', () => {
  expect(moveByStep(71, 7, 1)).toBe(72);
  expect(moveByStep(78, 7, 1)).toBe(79);
  expect(moveByStep(67, 7, -1)).toBe(66);
});
test('low voices are written up an octave', () => {
  const low = [48, 52, 55].map((midi, i) => ({ id: String(i), midi, start: i, len: 1 }));
  expect(octaveShift(low, 0)).toBeGreaterThanOrEqual(1);
  expect(octaveShift(low.map((n) => ({ ...n, midi: n.midi + 19 })), 7)).toBe(0);
});
test('finds Do', () => expect(findKey([67, 69, 71, 67].map((midi) => ({ midi, len: 1 })))).toBe(7));

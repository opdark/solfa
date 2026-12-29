import { expect, test } from 'vitest';
import { writeOut } from '../src/music/layout';
import { changeLength, movePitch, removeNotes, confirmNote } from '../src/music/edit';
import { Warp, songLength } from '../src/audio/player';
import { fromWav, toWav } from '../src/audio/wav';
import type { Song } from '../src/music/types';

const song = (notes: [number, number, number][], beats: 3 | 4 = 4): Song => ({ id: 's', name: 'x', createdAt: 0, bpm: 60, beats, key: 7, tuning: 0, notes: notes.map(([midi, start, len], i) => ({ id: String(i), midi, start, len })) });

test('a note across the bar line is tied, and gaps become rests', () => {
  const bars = writeOut(song([[67, 0, 1], [69, 3, 3]]));
  expect(bars.map((b) => b.map((g) => [g.note?.midi ?? 'rest', g.start, g.len, g.tieIn, g.tieOut]))).toEqual([
    [[67, 0, 1, false, false], ['rest', 1, 2, false, false], [69, 3, 1, false, true]],
    [[69, 4, 2, true, false], ['rest', 6, 2, false, false]]]);
});
test('every bar adds up, whatever the notes', () => {
  for (const beats of [3, 4] as const) for (let k = 0; k < 200; k++) {
    let at = 0; const notes: [number, number, number][] = [];
    for (let i = 0; i < 8; i++) { at += Math.floor(Math.random() * 3) / 2; const len = (1 + Math.floor(Math.random() * 10)) / 2; notes.push([67, at, len]); at += len; }
    for (const bar of writeOut(song(notes, beats))) expect(bar.reduce((s, g) => s + g.len, 0)).toBe(beats);
  }
});
test('editing', () => {
  const s = song([[67, 0, 1], [69, 1, 1], [71, 3, 1]]);
  expect(changeLength(s, '0', 1).notes.map((n) => [n.start, n.len])).toEqual([[0, 1.5], [1.5, 1], [3.5, 1]]);
  expect(changeLength(s, '1', 1).notes.map((n) => [n.start, n.len])).toEqual([[0, 1], [1, 1.5], [3, 1]]);
  expect(changeLength(s, '1', -1).notes[1].len).toBe(0.5);
  expect(movePitch(s, '2', 1).notes[2].midi).toBe(72);
  expect(removeNotes(s, new Set(['1'])).notes.map((n) => n.start)).toEqual([0, 3]);
  expect(confirmNote({ ...s, notes: [{ ...s.notes[0], unsure: 'x' }] }, '0').notes[0].unsure).toBeUndefined();
});
test('removing the opening bars closes the gap, removing from the middle leaves a rest', () => {
  const s = song([[60, 0, 1], [62, 2, 1], [67, 5, 1], [69, 9, 1]]);
  expect(removeNotes(s, new Set(['0', '1'])).notes.map((n) => n.start)).toEqual([1, 5]);
  expect(removeNotes(s, new Set(['1', '2'])).notes.map((n) => n.start)).toEqual([0, 9]);
  expect(removeNotes(s, new Set(['0', '1', '2', '3'])).notes).toEqual([]);
});
test('the line follows a voice that speeds up, and meets each note as it was sung', () => {
  const s = song([[67, 0, 1], [69, 1, 1], [71, 2, 2]]);
  s.notes[0].src = [1, 1.9]; s.notes[1].src = [2, 2.7]; s.notes[2].src = [2.8, 4.4];
  const w = new Warp(s);
  s.notes.forEach((n) => { expect(w.beat(n.src![0])).toBeCloseTo(n.start); expect(w.second(n.start)).toBeCloseTo(n.src![0]); });
  expect(w.beat(1.5)).toBeCloseTo(0.5);
  expect(songLength(s)).toBe(4);
});
test('recordings survive saving', () => {
  const pcm = new Float32Array([0, 0.5, -0.5, 1, -1]);
  const back = fromWav(toWav(pcm, 48000));
  expect(back.rate).toBe(48000);
  back.pcm.forEach((x, i) => expect(x).toBeCloseTo(pcm[i], 3));
});

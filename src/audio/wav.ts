export function toWav(pcm: Float32Array, rate: number): ArrayBuffer {
  const out = new ArrayBuffer(44 + pcm.length * 2), v = new DataView(out);
  const text = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); text(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  text(36, 'data'); v.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) v.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, pcm[i])) * 32767), true);
  return out;
}

/** Reads the files written by toWav. */
export function fromWav(wav: ArrayBuffer): { pcm: Float32Array<ArrayBuffer>; rate: number } {
  const v = new DataView(wav), pcm = new Float32Array((wav.byteLength - 44) >> 1);
  for (let i = 0; i < pcm.length; i++) pcm[i] = v.getInt16(44 + i * 2, true) / 32767;
  return { pcm, rate: v.getUint32(24, true) };
}

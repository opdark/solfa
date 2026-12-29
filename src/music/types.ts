/** One note of a song. Positions and lengths are in beats, always multiples of half a beat. */
export interface Note {
  id: string;
  /** The pitch that was sung, as a MIDI number (60 = middle C). */
  midi: number;
  start: number;
  len: number;
  /** More pitches struck together with this one, as a chord. */
  with?: number[];
  /** Where this note sits in the recording, in seconds. Missing for notes added by hand. */
  src?: [number, number];
  /** Why we are less certain about this note, in words for the singer. */
  unsure?: string;
}

export interface Other { notes: Note[]; below?: boolean; bass?: boolean; name?: string; /** Heard but not drawn. */ unseen?: boolean; /** Drawn as clearly as the singer's own. */ plain?: boolean }

/** How loud to sing: a level from `at` on, or a change that runs `to` a later beat. */
export interface Loudness { at: number; to?: number; sign: 'p' | 'mp' | 'mf' | 'f' | '<' | '>' }

export interface Song {
  id: string;
  name: string;
  createdAt: number;
  bpm: number;
  /** Beats in a bar. */
  beats: 3 | 4;
  /** Six-eight time: a bar of three beats, counted as six halves in two groups of three. */
  six?: boolean;
  /** First and last beat of each phrase, drawn as a curve with a breath after it. */
  phrases?: [number, number][];
  loudness?: Loudness[];
  /** Parts sounded by the app while `notes` are sung. Drawn above unless they lie below. */
  others?: Other[];
  /** Names written above the staff. */
  chords?: { at: number; name: string }[];
  /** Bars to show, when there may be fewer notes than that. */
  bars?: number;
  /** Written on the bass staff, at the pitch it is sung. */
  bass?: boolean;
  /** Pitch class of Do, 0 = C. */
  key: number;
  /** How far the singer's own tuning sits from concert pitch, in semitones (-0.5 to 0.5). */
  tuning: number;
  notes: Note[];
  recordingId?: string;
  /** Read from a music file rather than sung. */
  imported?: boolean;
}

export interface Recording {
  id: string;
  wav: ArrayBuffer;
  seconds: number;
}

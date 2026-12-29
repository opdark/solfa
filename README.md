# Solfa

Sing a tune, see it on the staff, hear it in Do Re Mi. All data stays in the browser (IndexedDB).

Live: https://opdark.github.io/solfa/ (every push to `main` is built and published by `.github/workflows/deploy.yml`)

- `npm run dev` opens the app at http://localhost:5183
- `npm test` checks music rules and note detection against simulated singers
- `npm run build` then `npm run e2e` runs the whole flow in Chrome with a simulated voice as the microphone

Sing from the staff: open a song, tap Sing it. `src/audio/assess.ts` compares the take with the written notes and rates six skills.

Lessons: `src/lessons/content.ts` holds the concepts and questions, `judge.ts` marks taps and singing, `src/ui/Learn.tsx` and `Challenge.tsx` are the two parts of each lesson.

Stage 2 (Reader) screens are in `src/ui/LearnReader.tsx` and `ChallengeReader.tsx`; `BarPlay.tsx` plays short examples that can be paused and started from any point.

Stage 3 (Melodist) screens are in `src/ui/LearnMelody.tsx` and `ChallengeMelody.tsx`, with shared parts in `melodyparts.tsx`.

Import: `src/music/import.ts` reads the tune from a MIDI or MusicXML file (`.mid`, `.musicxml`, `.xml`, `.mxl`), one note at a time, rounded to half beats.

Stage 4 (Part singer) screens are in `src/ui/LearnParts.tsx` and `ChallengeParts.tsx`, with shared parts in `partparts.tsx`.

Stage 5 (Ensemble singer) screens are in `src/ui/LearnEnsemble.tsx` and `ChallengeEnsemble.tsx`; its chords and four-part pieces are in `src/music/choir.ts`.

Stage 6 (A cappella arranger) screens are in `src/ui/LearnArrange.tsx` and `ChallengeArrange.tsx`, with shared parts in `arrangeparts.tsx`. `src/music/arrange.ts` holds the bass, voice-leading, texture and balance rules, `src/audio/beats.ts` hears mouth drums, and `src/audio/mixer.ts` plays and mixes recorded parts.

Home (`src/ui/Home.tsx`) is the first screen. Its moving picture is drawn in `Scene.tsx`, and stands still when the device asks for less motion. The singer is a photo by City Church CA on Unsplash (https://unsplash.com/photos/0oohfwLEyvU, Unsplash License), mirrored, brightened and cropped. Today, Songs and Lessons (`places.tsx`) are reached from it, and each has an arrow back to it.

Lessons (`src/ui/Lessons.tsx`) shows a roadmap (`Roadmap.tsx`) or a list, grouped by stage. `currentLesson` in `src/lessons/content.ts` decides which lesson is current.

Playback: `src/audio/rounds.ts` follows what is heard and, when Play non-stop is on, lines up the next time through before this one ends. `stretch.ts` plays a recording faster without raising its pitch.

Practice: `src/music/library.ts` holds the ready-made songs and writes each day's sight-singing tune, `src/music/bars.ts` splits songs for learning bar by bar, `src/practice.ts` works out the streak, skill levels and difficulty.

Where things are: `src/audio` (recording, pitch, note detection, playback), `src/music` (keys, notation, editing), `src/ui` (screens and staff), `src/db.ts` (storage and backup). The approved designs are generated from `../design`.

import { useEffect } from 'react';
import { remember, settings } from '../settings';
import { IconButton, go } from './kit';

export const PLACES = { today: ['Today', '/today'], songs: ['Songs', '/songs'], lessons: ['Lessons', '/lessons'] } as const;
export type Place = keyof typeof PLACES;
/** Where a song or a lesson goes back to: whichever of the three it was opened from. */
export const homePath = () => PLACES[settings().home][1];
export const homeName = () => PLACES[settings().home][0].toLowerCase();

/** The way back home, and the name of the place. */
export function PlaceTitle({ at }: { at: Place }) {
  useEffect(() => { if (settings().home !== at) remember('home', at); }, [at]);
  return <><IconButton icon="back" label="Home" onClick={() => go('/')} /><h1 className="grow">{PLACES[at][0]}</h1></>;
}

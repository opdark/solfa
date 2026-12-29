import type { Page } from '@playwright/test';
/** A new minor tune is made up each time, so it is read off the staff: names from the label, lengths from the drawing's own data. */
export async function settledTune(page: Page): Promise<number[][]> {
  return page.locator('.staff svg').evaluateAll((all) => {
    const UP: Record<string, number> = { La: 57, Ti: 59, Do: 60, Re: 62, Mi: 64, Fa: 65 }, out: number[][] = []; let start = 0;
    for (const svg of all) {
      const names = svg.getAttribute('aria-label')!.split(': ')[1].split(' '), lens = svg.getAttribute('data-lengths')!.split(' ').map(Number);
      names.forEach((n, i) => { out.push([UP[n], start, lens[i]]); start += lens[i]; });
    }
    return out;
  });
}

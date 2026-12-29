import { expect, type Page } from '@playwright/test';
/** Nothing runs off the side, nothing needs scrolling, and no two parts of a lesson lie over each other. */
export async function fits(page: Page, name: string) {
  expect(await page.evaluate(() => {
    const out: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth) out.push('page too wide');
    for (const m of document.querySelectorAll('main')) { if (m.scrollWidth > m.clientWidth) out.push('main too wide'); if (m.scrollHeight > m.clientHeight + 1) out.push(`main ${m.scrollHeight - m.clientHeight} too tall`); }
    const rows = [...document.querySelectorAll('.lesson > *:not(.stage), .stage > *, .dock > *')].map((e) => ({ e, r: e.getBoundingClientRect() })).filter(({ r }) => r.height > 0);
    rows.forEach((a, i) => rows.slice(i + 1).forEach((b) => { if (!a.e.contains(b.e) && !b.e.contains(a.e) && a.r.top < b.r.bottom - 1 && b.r.top < a.r.bottom - 1 && a.r.left < b.r.right - 1 && b.r.left < a.r.right - 1) out.push(`${a.e.className || a.e.tagName} over ${b.e.className || b.e.tagName}`); }));
    return out;
  }), `${name} fits`).toEqual([]);
}

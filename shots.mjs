// Contact sheets of the browser test's screenshots, for looking over the design.
import { chromium } from '@playwright/test';
const b = await chromium.launch({ channel: 'chrome' });
for (const [d, w, vw, vh] of [['phone', 300, 1850, 1330], ['desktop', 640, 1960, 1240]]) {
  const p = await b.newPage({ viewport: { width: vw, height: vh } });
  await p.goto('file:///' + process.cwd().replaceAll('\\', '/') + '/index.html');
  await p.setContent(`<body style="margin:6px;display:flex;flex-wrap:wrap;gap:8px;background:#889">${['1-songs', '2-ready', '3-recording', '4-check', '5-play', '6-standard', '8-list', '7-backup'].map((n) => `<img width=${w} src="test-results/${d}-${n}.png">`).join('')}`);
  await p.waitForLoadState('networkidle'); await p.screenshot({ path: `test-results/_${d}.png` });
}
await b.close();

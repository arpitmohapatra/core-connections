// Render static vs WordPress screenshots side by side (top N px) for a quick visual check.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const dir = new URL('./build/shots/', import.meta.url).pathname;
const names = process.argv.slice(2);
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 1000 } });
for (const n of names) {
  writeFileSync(`${dir}cmp.html`, `<body style="margin:0;display:flex;gap:8px;background:#f0f"><img src="${n}.static.png" style="width:690px;align-self:flex-start"><img src="${n}.wp.png" style="width:690px;align-self:flex-start"></body>`);
  await p.goto(`file://${dir}cmp.html`); await p.waitForTimeout(300);
  const h = await p.evaluate(() => Math.max(...[...document.images].map(i => i.getBoundingClientRect().height)));
  await p.setViewportSize({ width: 1400, height: Math.min(Math.ceil(h), 6000) });
  await p.screenshot({ path: `${dir}${n}.compare.png` });
}
await b.close();

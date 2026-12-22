// Hover every visible link on a page and report links whose text becomes
// invisible: text colour ≈ the background behind it, opacity ~0, or hidden.
// Any such link on the WordPress site fails; the static site's count is shown for comparison.
//
// Usage: node hover-check.mjs [file-filter]   (exit 1 if any link vanishes)

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const HERE = dirname(fileURLToPath(import.meta.url));
const WP = 'http://localhost:8888';
const STATIC = 'http://127.0.0.1:8090';
const filter = process.argv.slice(2).find((a) => !a.startsWith('--'));
const pages = JSON.parse(readFileSync(join(HERE, 'build', 'pages.json'), 'utf8'))
  .filter((p) => !filter || p.file.includes(filter));
const wpPath = (p) => (p.front ? '/' : `/${p.parent ? p.parent + '/' : ''}${p.slug}/`);

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
const page = await ctx.newPage();

async function hoverAll(url) {
  await page.goto(url, { waitUntil: 'networkidle' });
  // Show scroll-reveal content and stop transitions so hover states apply at once.
  await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important} [data-reveal]{opacity:1!important;transform:none!important}' });
  const n = await page.evaluate(() => document.querySelectorAll('a[href]').length);
  const out = [];
  for (let i = 0; i < n; i++) {
    const link = page.locator('a[href]').nth(i);
    const info = await link.evaluate((a) => {
      const r = a.getBoundingClientRect();
      const label = (a.textContent || a.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 40);
      return { visible: r.width > 0 && r.height > 0 && getComputedStyle(a).visibility !== 'hidden', label, cls: a.className, inNav: !!a.closest('.nav__menu, #site-nav') };
    });
    if (!info.visible || info.inNav && (await page.viewportSize()).width < 800) continue;
    try { await link.hover({ timeout: 2000 }); } catch { continue; }
    const state = await link.evaluate((a) => {
      const parse = (c) => { const m = c.match(/[\d.]+/g) || [0, 0, 0, 0]; return { r: +m[0], g: +m[1], b: +m[2], a: m[3] === undefined ? 1 : +m[3] }; };
      const cs = getComputedStyle(a);
      // Effective background: own background if opaque, else nearest opaque ancestor.
      let bg = null;
      for (let el = a; el; el = el.parentElement) {
        const c = parse(getComputedStyle(el).backgroundColor);
        // A translucent layer (e.g. a glass button over a photo) hides what's behind: unknown.
        if (c.a > 0 && c.a <= 0.5) { bg = null; break; }
        if (c.a > 0.5) { bg = c; break; }
        if (getComputedStyle(el).backgroundImage !== 'none') { bg = null; break; }
      }
      let opacity = 1;
      for (let el = a; el; el = el.parentElement) opacity *= +getComputedStyle(el).opacity;
      const fg = parse(cs.color);
      const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
      const contrast = bg ? (Math.max(lum(fg), lum(bg)) + 0.05) / (Math.min(lum(fg), lum(bg)) + 0.05) : null;
      return { color: cs.color, bg: bg ? `rgb(${bg.r}, ${bg.g}, ${bg.b})` : 'image', contrast, opacity, hidden: cs.visibility === 'hidden' || fg.a === 0 };
    });
    out.push({ ...info, ...state });
  }
  await page.mouse.move(0, 0);
  return out;
}

const invisible = (s) => s.hidden || s.opacity < 0.2 || (s.contrast !== null && s.contrast < 1.3);
let regressions = 0;
for (const p of pages) {
  const a = await hoverAll(`${STATIC}/${p.file}`);
  const b = await hoverAll(WP + wpPath(p));
  // Any link that vanishes on hover in WordPress fails, whether or not the static site shares the bug.
  const bad = b.filter(invisible);
  regressions += bad.length;
  console.log(`${p.file.padEnd(26)} ${b.length} links hovered, ${bad.length} invisible on hover (static: ${a.filter(invisible).length})`);
  for (const s of bad.slice(0, 8)) {
    console.log(`   "${s.label}" .${s.cls || '-'}  ${s.color} on ${s.bg} (contrast ${s.contrast?.toFixed(2)}, opacity ${s.opacity})`);
  }
}
await browser.close();
console.log(`\n${regressions} links invisible on hover in WordPress`);
process.exit(regressions ? 1 : 0);

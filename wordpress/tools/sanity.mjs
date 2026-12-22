// Whole-site sanity check of the WordPress build. For every page:
//   - every internal link answers 200 (external links are listed, not fetched)
//   - every image loads
//   - no JavaScript errors in the console
//   - desktop and phone (390px): no sideways scrolling
//   - phone: the menu button opens and closes the menu
//
// Usage: node sanity.mjs [file-filter]   (exit 1 on any failure)

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const HERE = dirname(fileURLToPath(import.meta.url));
const WP = 'http://localhost:8888';
const filter = process.argv[2];
const pages = JSON.parse(readFileSync(join(HERE, 'build', 'pages.json'), 'utf8'))
  .filter((p) => !filter || p.file.includes(filter));
const wpPath = (p) => (p.front ? '/' : `/${p.parent ? p.parent + '/' : ''}${p.slug}/`);

const browser = await chromium.launch();
const failures = [];
const fail = (page, msg) => { failures.push(`${page}: ${msg}`); };
const checked = new Map();
const external = new Set();

for (const p of pages) {
  const url = WP + wpPath(p);
  for (const vp of [{ width: 1280, height: 900, name: 'desktop' }, { width: 390, height: 844, name: 'phone' }]) {
    const ctx = await browser.newContext({ viewport: vp, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    const res = await page.goto(url, { waitUntil: 'networkidle' });
    if (res.status() !== 200) fail(p.file, `${vp.name} page status ${res.status()}`);

    // Load lazy images: scroll through the page.
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } window.scrollTo(0, 0); });
    await page.waitForLoadState('networkidle');

    const broken = await page.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.getAttribute('src')).map((i) => i.getAttribute('src')));
    broken.forEach((src) => fail(p.file, `${vp.name} broken image ${src}`));

    // Fonts: the first family named for body text and headings must be requested by the
    // page (a Google Fonts link naming it). Checked from the markup, not the network,
    // so the result doesn't depend on how fast Google answers.
    const missingFonts = await page.evaluate(() => {
      const links = [...document.querySelectorAll('link[rel="stylesheet"][href*="fonts.googleapis.com"]')].map((l) => decodeURIComponent(l.href));
      const out = [];
      for (const sel of ['body', 'h1', 'h2', 'p']) {
        const el = document.querySelector(sel);
        if (!el) continue;
        const fam = getComputedStyle(el).fontFamily.split(',')[0].trim().replace(/["']/g, '');
        if (/^(system-ui|sans-serif|serif|monospace|-apple-system)$/i.test(fam)) continue;
        if (!links.some((h) => h.includes('family=' + fam.replace(/ /g, '+')))) out.push(`${sel}: ${fam}`);
      }
      return out;
    });
    missingFonts.forEach((f) => fail(p.file, `${vp.name} font not requested by the page (${f})`));

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (overflow > 1) fail(p.file, `${vp.name} scrolls sideways by ${overflow}px`);

    if (vp.name === 'phone') {
      const toggle = page.locator('.nav__toggle, .nav-toggle').first();
      if (await toggle.count()) {
        await toggle.click();
        const open = await toggle.getAttribute('aria-expanded');
        const menuVisible = await page.locator('#nav-menu, #site-nav').first().isVisible();
        if (open !== 'true' || !menuVisible) fail(p.file, `phone menu did not open (aria-expanded=${open}, visible=${menuVisible})`);
        await toggle.click();
        if ((await toggle.getAttribute('aria-expanded')) !== 'false') fail(p.file, 'phone menu did not close');
      } else {
        if (!p.front) fail(p.file, 'no menu button on phone');
      }
    } else {
      const hrefs = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => a.href));
      for (const h of hrefs) {
        const u = new URL(h);
        if (/^(mailto|tel):/.test(u.protocol)) continue;
        if (u.origin !== WP) { external.add(u.origin + u.pathname); continue; }
        const key = u.origin + u.pathname;
        if (!checked.has(key)) {
          const r = await fetch(key, { redirect: 'manual' });
          checked.set(key, r.status);
        }
        const st = checked.get(key);
        if (st !== 200) fail(p.file, `link ${u.pathname}${u.hash} → ${st}`);
        if (u.hash.length > 1 && u.pathname === new URL(url).pathname) {
          const exists = await page.evaluate((id) => !!document.getElementById(id), decodeURIComponent(u.hash.slice(1)));
          if (!exists) fail(p.file, `anchor ${u.hash} missing on this page`);
        }
      }
    }
    errors.forEach((e) => fail(p.file, `${vp.name} console error: ${e.slice(0, 160)}`));
    await ctx.close();
  }
  console.log(`checked ${p.file}`);
}

// Anchors on other pages (e.g. /services/#pelvic): confirm the target id exists.
const ctx = await browser.newContext();
const page = await ctx.newPage();
const anchorLinks = new Set();
for (const p of pages) {
  await page.goto(WP + wpPath(p));
  (await page.evaluate(() => [...document.querySelectorAll('a[href*="#"]')].map((a) => a.href))).forEach((h) => anchorLinks.add(h));
}
for (const h of anchorLinks) {
  const u = new URL(h);
  if (u.origin !== WP || u.hash.length < 2) continue;
  await page.goto(u.origin + u.pathname);
  const exists = await page.evaluate((id) => !!document.getElementById(id), decodeURIComponent(u.hash.slice(1)));
  if (!exists) fail(u.pathname, `anchor ${u.hash} (linked from elsewhere) missing`);
}
await browser.close();

console.log(`\n${checked.size} internal URLs, ${anchorLinks.size} anchor links, ${external.size} external links (not fetched)`);
if (failures.length) {
  console.log(`\n${failures.length} problems:`);
  [...new Set(failures)].forEach((f) => console.log('  ' + f));
  process.exit(1);
}
console.log('all checks passed');

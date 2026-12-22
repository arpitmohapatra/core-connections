// Check the WordPress build against the static site.
//
//  1. Editor: every page opens in the block editor with no invalid blocks
//     (what staff would see as "This block contains unexpected content").
//  2. Output: each page's <main> renders the same elements, classes and text
//     as the static page.
//  3. Screenshots of both, side by side, in build/shots/.
//
// Needs the static site served at http://127.0.0.1:8090 (python3 -m http.server 8090).
// Usage: node verify.mjs [slug-filter]

import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const HERE = dirname(fileURLToPath(import.meta.url));
const WP = 'http://localhost:8888';
const STATIC = 'http://127.0.0.1:8090';
const filter = process.argv[2];
const shots = join(HERE, 'build', 'shots');
mkdirSync(shots, { recursive: true });

const pages = JSON.parse(readFileSync(join(HERE, 'build', 'pages.json'), 'utf8'))
  .filter((p) => !filter || p.file.includes(filter));
const wpPath = (p) => (p.front ? '/' : `/${p.parent ? p.parent + '/' : ''}${p.slug}/`);

const browser = await chromium.launch();

// ---- 1. Editor validity ----
const ed = await browser.newPage();
await ed.goto(WP + '/wp-login.php');
await ed.fill('#user_login', 'admin');
await ed.fill('#user_pass', 'password');
await ed.click('#wp-submit');
await ed.waitForURL(/wp-admin/);
const ids = await ed.evaluate(async () => (await (await fetch('/wp-json/wp/v2/pages?per_page=100&_fields=id,link', { headers: { 'X-WP-Nonce': wpApiSettings.nonce } })).json()));
let invalidTotal = 0;
for (const p of pages) {
  const id = ids.find((x) => new URL(x.link).pathname === wpPath(p))?.id;
  await ed.goto(`${WP}/wp-admin/post.php?post=${id}&action=edit`);
  await ed.waitForFunction(() => window.wp?.data?.select('core/block-editor')?.getBlocks().length > 0, null, { timeout: 60000 });
  const bad = await ed.evaluate(() => {
    const out = [];
    const walk = (bs) => bs.forEach((b) => { if (!b.isValid) out.push(b.name); walk(b.innerBlocks); });
    walk(wp.data.select('core/block-editor').getBlocks());
    return out;
  });
  invalidTotal += bad.length;
  console.log(`editor ${p.file.padEnd(26)} ${bad.length ? 'INVALID: ' + bad.join(', ') : 'all blocks valid'}`);
}

// ---- 2. Structure + 3. screenshots ----
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
const view = await ctx.newPage();

async function signature(url) {
  await view.goto(url, { waitUntil: 'networkidle' });
  return view.evaluate(() => {
    const IGNORE_CLASS = /^(wp-|is-visible|motion-|rise-word|cc-s-|is-reveal|is-motion-|alignnone|size-)/;
    const main = document.querySelector('main');
    const out = [];
    const walk = (el, depth) => {
      for (const c of el.children) {
        const tag = c.tagName.toLowerCase();
        if (tag === 'svg' || tag === 'script') { out.push(`${'  '.repeat(depth)}${tag}`); continue; }
        const cls = [...c.classList].filter((x) => !IGNORE_CLASS.test(x)).sort().join('.');
        const own = [...c.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').replace(/\s+/g, ' ').trim();
        const href = c.getAttribute('href') ? ' →' + new URL(c.href, location.href).pathname.replace(/(index)?\.html$/, '').replace(/\/$/, '').split('/').pop() : '';
        out.push(`${'  '.repeat(depth)}${tag}${cls ? '.' + cls : ''}${href}${own ? ' "' + own.slice(0, 40) + '"' : ''}`);
        walk(c, depth + 1);
      }
    };
    walk(main, 0);
    return out;
  });
}

let diffPages = 0;
for (const p of pages) {
  const a = await signature(`${STATIC}/${p.file}`);
  await view.screenshot({ path: join(shots, p.file.replace(/\//g, '_') + '.static.png'), fullPage: true });
  const b = await signature(WP + wpPath(p));
  await view.screenshot({ path: join(shots, p.file.replace(/\//g, '_') + '.wp.png'), fullPage: true });
  const diffs = [];
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n && diffs.length < 6; i++) {
    if (a[i] !== b[i]) diffs.push(`    line ${i}\n      static: ${a[i]}\n      wp:     ${b[i]}`);
  }
  if (diffs.length) diffPages++;
  console.log(`output ${p.file.padEnd(26)} ${a.length} vs ${b.length} elements ${diffs.length ? 'DIFFERS' : 'match'}`);
  if (diffs.length) console.log(diffs.join('\n'));
}

await browser.close();
console.log(`\n${invalidTotal} invalid blocks; ${diffPages} of ${pages.length} pages differ in structure. Screenshots: ${shots}`);

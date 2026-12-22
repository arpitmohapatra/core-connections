// Convert the static site's pages into WordPress block content.
//
// Runs inside the local block editor (Playwright) so every block is built and
// serialized by WordPress's own block API: what it writes is valid block
// markup by construction. Output: build/pages.json (content with {{...}}
// placeholders for links and images, resolved per target site by push.mjs)
// and the theme's assets/css/content-utilities.css (former inline styles).
//
// Usage: node convert.mjs

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openEditor } from './editor.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const THEME = join(HERE, '..', 'themes', 'cc-clinic');

// file → page. parent is a slug; template '' is the default page template.
export const PAGES = [
  { file: 'index.html', slug: 'choose-a-clinic', template: 'template-splash.php', front: true },
  { file: 'home.html', slug: 'home' },
  { file: 'about.html', slug: 'about' },
  { file: 'services.html', slug: 'services' },
  { file: 'conditions.html', slug: 'conditions' },
  { file: 'approach.html', slug: 'approach' },
  { file: 'contact.html', slug: 'contact' },
  { file: 'fees.html', slug: 'fees' },
  { file: 'directions.html', slug: 'directions' },
  { file: 'telehealth.html', slug: 'telehealth' },
  { file: 'careers.html', slug: 'careers' },
  { file: 'policies.html', slug: 'policies' },
  { file: 'blog.html', slug: 'blog' },
  { file: 'pessary/index.html', slug: 'pessary' },
  { file: 'pessary/about.html', slug: 'about', parent: 'pessary' },
  { file: 'pessary/team.html', slug: 'team', parent: 'pessary' },
  { file: 'pessary/conditions.html', slug: 'conditions', parent: 'pessary' },
  { file: 'pessary/pessaries.html', slug: 'pessaries', parent: 'pessary' },
  { file: 'pessary/fitting.html', slug: 'fitting', parent: 'pessary' },
  { file: 'pessary/referrals.html', slug: 'referrals', parent: 'pessary' },
  { file: 'pessary/careers.html', slug: 'careers', parent: 'pessary' },
  { file: 'pessary/faq.html', slug: 'faq', parent: 'pessary' },
  { file: 'pessary/contact.html', slug: 'contact', parent: 'pessary' },
];

// Static file (relative to the repo root) → page path used in {{url:...}}.
const PATH_FOR_FILE = Object.fromEntries(
  PAGES.map((p) => [p.file, p.front ? '' : p.parent ? `${p.parent}/${p.slug}` : p.slug]),
);
PATH_FOR_FILE['team.html'] = 'about#team';
PATH_FOR_FILE['pessary/visit.html'] = 'pessary/contact';

/** The in-browser converter. Runs in the editor page; must be self-contained. */
function convertInBrowser({ html, file, pathForFile }) {
  const { createBlock, serialize } = wp.blocks;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const dir = file.includes('/') ? file.slice(0, file.lastIndexOf('/') + 1) : '';
  const report = { fallbacks: [], images: new Set(), styles: {} };

  const INLINE = new Set(['a', 'b', 'strong', 'i', 'em', 'span', 'small', 'br', 'code', 'sup', 'sub', 'abbr', 'time', 'mark', 's', 'u', 'q', 'cite', 'kbd', 'wbr']);
  const OPAQUE = new Set(['svg', 'iframe', 'button', 'form', 'input', 'select', 'textarea', 'table', 'video', 'audio', 'script', 'style', 'picture', 'canvas', 'noscript', 'template', 'hr', 'img']);
  // Attributes the conversion knows how to carry; anything else keeps the element as raw HTML.
  const CARRIED = new Set(['class', 'id', 'style', 'data-reveal', 'data-motion', 'aria-labelledby', 'aria-label', 'role']);
  // Containers that become groups (which can store aria-label).
  const GROUPISH = (el) => !INLINE.has(el.tagName.toLowerCase()) && !/^(h[1-6]|details|ul|ol|p)$/i.test(el.tagName);

  /** Resolve a link/src from this page into a placeholder or absolute URL. */
  function resolve(url, kind) {
    if (!url || /^(https?:|mailto:|tel:|#|data:|\{\{)/.test(url)) return url;
    let [path, frag] = url.split('#');
    const parts = (dir + path).split('/');
    const out = [];
    for (const p of parts) { if (p === '..') out.pop(); else if (p && p !== '.') out.push(p); }
    const target = out.join('/');
    if (kind === 'src' || /\.(jpe?g|png|webp|gif|svg)$/i.test(target)) {
      if (/\.svg$/i.test(target) || target.startsWith('pessary/')) {
        const name = target.replace(/^images\//, '').replace(/^pessary\//, 'pessary/');
        return `{{theme}}/images/${name}`;
      }
      const name = target.replace(/^images\//, '');
      report.images.add(name);
      return `{{img:${name}}}`;
    }
    if (target === '' || target.endsWith('/')) return `{{url:${pathForFile[target + 'index.html'] ?? ''}}}${frag ? '#' + frag : ''}`;
    if (target in pathForFile) return `{{url:${pathForFile[target]}}}${frag ? '#' + frag : ''}`;
    if (/\.(pdf|docx?)$/i.test(target)) return `{{file:${target}}}`;
    return url;
  }

  // Rewrite links and image sources once, up front.
  doc.querySelectorAll('[href]').forEach((el) => el.setAttribute('href', resolve(el.getAttribute('href'), 'href')));
  doc.querySelectorAll('img[src]').forEach((el) => el.setAttribute('src', resolve(el.getAttribute('src'), 'src')));

  /** Inline styles become generated classes (written to content-utilities.css). */
  function styleClass(style) {
    const norm = style.trim().replace(/\s*;\s*$/, '').replace(/\s+/g, ' ');
    if (!norm) return '';
    let h = 0;
    for (const c of norm) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const cls = 'cc-s-' + h.toString(36);
    report.styles[cls] = norm;
    return cls;
  }

  /** className for a block: original classes + markers for things blocks can't store. */
  function classesOf(el, extra = []) {
    const cls = (el.getAttribute('class') || '').split(/\s+/).filter(Boolean);
    if (el.hasAttribute('data-reveal')) cls.push('is-reveal');
    if (el.hasAttribute('data-motion')) cls.push('is-motion-' + el.getAttribute('data-motion'));
    if (el.getAttribute('style')) cls.push(styleClass(el.getAttribute('style')));
    if (el.getAttribute('role') === 'list') cls.push('cc-role-list');
    return [...cls, ...extra].filter(Boolean).join(' ') || undefined;
  }

  function carriable(el) {
    for (const a of el.attributes) {
      if (!CARRIED.has(a.name)) return false;
      if (a.name === 'role' && a.value !== 'list') return false;
    }
    return true;
  }

  /** True when el holds only text and simple inline markup (what a paragraph can store). */
  function inlineOnly(el) {
    for (const n of el.childNodes) {
      if (n.nodeType === 3 || n.nodeType === 8) continue;
      if (n.nodeType !== 1) return false;
      const t = n.tagName.toLowerCase();
      if (!INLINE.has(t)) return false;
      if (!inlineOnly(n)) return false;
    }
    return true;
  }

  function hasEmptyInline(el) {
    return [...el.querySelectorAll('*')].some((d) => !/^(BR|WBR)$/.test(d.tagName) && !d.textContent.trim());
  }

  function hasBlockChildren(el) {
    return [...el.childNodes].some((n) => n.nodeType === 1);
  }

  function strayText(el) {
    return [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  }

  function cleanInner(el) {
    // Comments carry notes for developers, not content.
    const clone = el.cloneNode(true);
    const walker = document.createTreeWalker(clone, NodeFilter.SHOW_COMMENT);
    const dead = [];
    while (walker.nextNode()) dead.push(walker.currentNode);
    dead.forEach((c) => c.remove());
    // Source line breaks are just spaces in HTML, but the editor would store them as <br>.
    return clone.innerHTML.replace(/\s*\n\s*/g, ' ').trim();
  }

  // WordPress 7.2's Custom HTML block no longer serializes its content through
  // the block API, but still reads the classic <!-- wp:html -->...<!-- /wp:html -->
  // form as valid. Keep the markup aside and splice it in after serializing.
  const rawHtml = [];
  function raw(el, why) {
    report.fallbacks.push(`${why}: <${el.tagName.toLowerCase()} class="${el.getAttribute('class') || ''}">`);
    rawHtml.push(el.outerHTML);
    return createBlock('core/html', {});
  }

  function attrsFor(el, extra) {
    const a = { className: classesOf(el, extra) };
    if (el.id) a.anchor = el.id;
    if (el.getAttribute('aria-label')) a.ariaLabel = el.getAttribute('aria-label');
    return a;
  }

  /** Link cards (<a> wrapping blocks): the href rides on an inner link the theme hoists back out. */
  function hoistLink(a) {
    const href = a.getAttribute('href');
    // Prefer the "Learn more"/"Enter site" label; if it holds an icon, use the heading.
    const label = a.querySelector('[class*="__more"], [class*="__go"]');
    const plain = (e) => e && inlineOnly(e) && !hasEmptyInline(e);
    const target = plain(label) ? label : [...a.querySelectorAll('h1,h2,h3,h4,h5,h6')].find(plain);
    if (!target) return false;
    const link = document.createElement('a');
    link.className = 'cc-hoist';
    link.setAttribute('href', href);
    if (a.getAttribute('target')) link.setAttribute('target', a.getAttribute('target'));
    if (a.getAttribute('rel')) link.setAttribute('rel', a.getAttribute('rel'));
    while (target.firstChild) link.appendChild(target.firstChild);
    target.appendChild(link);
    a.removeAttribute('href');
    a.removeAttribute('target');
    a.removeAttribute('rel');
    return true;
  }

  function convert(el) {
    if (el.nodeType !== 1) return [];
    const tag = el.tagName.toLowerCase();

    if (tag === 'img') {
      const src = el.getAttribute('src') || '';
      const imgOk = [...el.attributes].every((a) => CARRIED.has(a.name) || ['src', 'alt', 'width', 'height', 'loading', 'decoding'].includes(a.name));
      if (!src.startsWith('{{img:') || !imgOk) return [raw(el, 'logo/svg image')];
      const name = src.slice(6, -2);
      return [createBlock('core/image', {
        url: src,
        alt: el.getAttribute('alt') || '',
        className: classesOf(el),
        width: undefined,
      })];
    }
    if (OPAQUE.has(tag)) return [raw(el, tag)];
    if (INLINE.has(tag) && inlineOnly(el) && el.textContent.trim()) {
      // An inline element standing alone as a block (a button link, a span label):
      // a paragraph the theme unwraps on output, so the markup stays exactly as it was.
      // Paragraph text keeps an inline element's attributes (href, target, aria-label...).
      return [createBlock('core/paragraph', { content: el.outerHTML, className: 'cc-unwrap' })];
    }
    if (tag === 'a' && hasBlockChildren(el) && !inlineOnly(el)) {
      // Link card: the href moves onto an inner link staff can edit; the theme moves it back out.
      if (strayText(el)) return [raw(el, 'link card text')];
      if (!hoistLink(el)) return [raw(el, 'link card')];
      if (!carriable(el)) return [raw(el, 'link card attributes')];
      return [createBlock('core/group', { tagName: 'a', ...attrsFor(el) }, [...el.children].flatMap(convert))];
    }
    if (!carriable(el)) return [raw(el, 'attributes')];
    if (el.hasAttribute('aria-label') && !GROUPISH(el)) return [raw(el, 'aria-label')];

    if (/^h[1-6]$/.test(tag)) {
      if (!inlineOnly(el)) return [raw(el, 'complex heading')];
      return [createBlock('core/heading', { level: +tag[1], content: cleanInner(el), ...attrsFor(el) })];
    }

    if (tag === 'details') {
      const summary = el.querySelector(':scope > summary');
      if (summary && inlineOnly(summary) && !strayText(el)) {
        const kids = [...el.children].filter((c) => c !== summary).flatMap(convert);
        return [createBlock('core/details', { summary: cleanInner(summary), ...attrsFor(el) }, kids)];
      }
      return [raw(el, 'details')];
    }

    if ((tag === 'ul' || tag === 'ol') && [...el.children].every((li) => li.tagName === 'LI' && inlineOnly(li) && carriable(li)) && !strayText(el)) {
      const items = [...el.children].map((li) => createBlock('core/list-item', { content: cleanInner(li), className: classesOf(li) }));
      if ([...el.children].some(hasEmptyInline)) return [raw(el, 'list with empty inline element')];
      return [createBlock('core/list', { ordered: tag === 'ol', ...attrsFor(el) }, items)];
    }

    if (inlineOnly(el) && !(el.hasAttribute('aria-label') && el.children.length)) {
      if (!el.textContent.trim() && !el.querySelector('br')) {
        // Empty decorative element (e.g. <i> dots, spacers): keep exactly.
        return [raw(el, 'empty element')];
      }
      // The editor drops empty inline elements (decorative dots like <i></i>).
      if (hasEmptyInline(el)) return [raw(el, 'empty inline element')];
      const extra = tag === 'p' ? [] : ['cc-tag-' + tag];
      return [createBlock('core/paragraph', { content: cleanInner(el), ...attrsFor(el, extra) })];
    }

    // A container: a group keeping the original element name.
    if (strayText(el)) return [raw(el, 'mixed text and blocks')];
    return [createBlock('core/group', { tagName: tag, ...attrsFor(el) }, [...el.children].flatMap(convert))];
  }

  const main = doc.querySelector('main');
  const blocks = [...main.children].flatMap(convert);
  const title = (doc.title || '').split('|')[0].trim();
  const description = doc.querySelector('meta[name="description"]')?.getAttribute('content') || '';
  let n = 0;
  const content = serialize(blocks).replace(/<!-- wp:html \/-->/g, () => `<!-- wp:html -->\n${rawHtml[n++]}\n<!-- /wp:html -->`);
  if (n !== rawHtml.length) throw new Error(`raw HTML blocks: placed ${n} of ${rawHtml.length}`);
  return {
    content,
    title,
    description,
    images: [...report.images],
    styles: report.styles,
    fallbacks: report.fallbacks,
  };
}

const { browser, page } = await openEditor();
const out = [];
const allStyles = {};
for (const p of PAGES) {
  const html = readFileSync(join(ROOT, p.file), 'utf8');
  const r = await page.evaluate(convertInBrowser, { html, file: p.file, pathForFile: PATH_FOR_FILE });
  Object.assign(allStyles, r.styles);
  out.push({ ...p, title: r.title, description: r.description, content: r.content, images: r.images });
  console.log(`${p.file.padEnd(26)} ${String(r.content.length).padStart(6)} chars, ${r.fallbacks.length} raw-HTML blocks`);
  for (const f of r.fallbacks) console.log('     ' + f);
}
await browser.close();

mkdirSync(join(HERE, 'build'), { recursive: true });
writeFileSync(join(HERE, 'build', 'pages.json'), JSON.stringify(out, null, 1));

// Former inline styles. !important because inline styles outranked the stylesheet.
const css = ['/* Generated by wordpress/tools/convert.mjs from the static pages\' inline styles. Do not edit. */']
  .concat(Object.entries(allStyles).sort().map(([cls, decl]) =>
    `.${cls}{${decl.split(';').map((d) => d.trim()).filter(Boolean).map((d) => d + ' !important').join(';')}}`))
  .join('\n') + '\n';
writeFileSync(join(THEME, 'assets', 'css', 'content-utilities.css'), css);
console.log(`\nwrote build/pages.json (${out.length} pages) and ${Object.keys(allStyles).length} utility classes`);

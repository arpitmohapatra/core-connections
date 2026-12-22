// Push converted pages (build/pages.json) and their photos to a WordPress site
// through the REST API. Creates or updates pages by slug, so it can be re-run.
//
//   node push.mjs local      → http://localhost:8888 (wp-env)
//   node push.mjs staging    → site in ~/.config/core-connections/wp-access.txt
//                              (keys staging_site, staging_username, staging_app_password)
//
// The cc-clinic theme must already be installed on the target: WordPress's API
// can't upload themes.

import { readFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const target = process.argv[2] || 'local';

function readAccess() {
  const f = join(homedir(), '.config', 'core-connections', 'wp-access.txt');
  const out = {};
  for (const line of readFileSync(f, 'utf8').split('\n')) {
    const m = line.match(/^\s*([\w ()-]+?)\s*:\s*(.+?)\s*$/);
    if (m) out[m[1].toLowerCase()] = m[2];
  }
  return out;
}

let site, user, pass;
if (target === 'local') {
  site = 'http://localhost:8888';
  user = 'admin';
  pass = readFileSync(join(HERE, 'build', 'local-app-password'), 'utf8').trim();
} else if (target === 'staging') {
  const a = readAccess();
  site = (a.staging_site || '').replace(/\/$/, '');
  user = a.staging_username;
  pass = a.staging_app_password;
  if (!site || !user || !pass) throw new Error('Add staging_site, staging_username and staging_app_password to wp-access.txt');
} else {
  throw new Error('target must be local or staging (never the live site from this script)');
}

const auth = 'Basic ' + Buffer.from(`${user}:${pass}`).toString('base64');

async function api(path, opts = {}) {
  const res = await fetch(`${site}/wp-json${path}`, {
    ...opts,
    headers: { Authorization: auth, ...(opts.body && !(opts.body instanceof Buffer) ? { 'Content-Type': 'application/json' } : {}), ...(opts.headers || {}) },
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  if (!res.ok) throw new Error(`${opts.method || 'GET'} ${path} → ${res.status}: ${typeof data === 'string' ? data.slice(0, 300) : data.message}`);
  return data;
}

const me = await api('/wp/v2/users/me?context=edit');
if (!me.roles?.includes('administrator')) throw new Error(`${user} is not an administrator on ${site}`);
const theme = (await api('/wp/v2/themes?status=active'))[0];
if (theme?.stylesheet !== 'cc-clinic') throw new Error(`The active theme on ${site} is ${theme?.stylesheet}; install and activate cc-clinic first.`);
const themeUrl = `${site}/wp-content/themes/cc-clinic/assets`;
console.log(`→ ${site} as ${user}`);

const pages = JSON.parse(readFileSync(join(HERE, 'build', 'pages.json'), 'utf8'));

// --- Photos → Media Library (matched by file name, uploaded once) ---
const media = {};
const wanted = [...new Set(pages.flatMap((p) => p.images))];
for (const name of wanted) {
  const slug = basename(name).replace(/\.[^.]+$/, '').toLowerCase();
  const found = await api(`/wp/v2/media?slug=${encodeURIComponent(slug)}&_fields=id,source_url`);
  if (found.length) {
    media[name] = found[0];
    continue;
  }
  const file = join(ROOT, 'images', name);
  if (!existsSync(file)) { console.warn(`  missing image ${name}`); continue; }
  const type = /\.png$/i.test(name) ? 'image/png' : /\.webp$/i.test(name) ? 'image/webp' : 'image/jpeg';
  const up = await api('/wp/v2/media', {
    method: 'POST',
    body: readFileSync(file),
    headers: { 'Content-Type': type, 'Content-Disposition': `attachment; filename="${basename(name)}"` },
  });
  media[name] = { id: up.id, source_url: up.source_url };
  console.log(`  uploaded ${name}`);
}

// --- Pages: parents first ---
const byPath = {};
const pathOf = (p) => (p.parent ? `${p.parent}/${p.slug}` : p.slug);
const urlFor = (path) => (path === '' ? `${site}/` : `${site}/${path.replace(/#.*/, '')}/`);

// Image blocks: point at the Media Library item (id + wp-image-N class), so
// WordPress adds sizes/srcset and staff can replace the photo.
function linkImages(content) {
  return content.replace(/<!-- wp:image (\{.*?\}) -->\s*<figure([^>]*)><img src="\{\{img:([^}]+)\}\}"([^>]*?)\/?>/g, (all, json, fig, name, rest) => {
    const m = media[name];
    if (!m) return all;
    const attrs = JSON.parse(json);
    attrs.id = m.id;
    const cls = /class="/.test(rest) ? rest.replace(/class="/, `class="wp-image-${m.id} `) : `${rest} class="wp-image-${m.id}"`;
    return `<!-- wp:image ${JSON.stringify(attrs)} -->\n<figure${fig}><img src="{{img:${name}}}"${cls}/>`;
  });
}

function resolve(content) {
  return linkImages(content)
    .replace(/\{\{theme\}\}/g, themeUrl)
    .replace(/\{\{img:([^}]+)\}\}/g, (_, n) => media[n]?.source_url || `${themeUrl}/images/${n}`)
    .replace(/\{\{url:([^}]*)\}\}/g, (_, path) => {
      const front = pages.find((p) => p.front);
      if (path === '' && front) return `${site}/`;
      return urlFor(path);
    })
    .replace(/\{\{file:([^}]+)\}\}/g, (_, f) => `${site}/${f}`);
}

async function findPage(slug, parentId) {
  const list = await api(`/wp/v2/pages?slug=${encodeURIComponent(slug)}&status=publish,draft,private&context=edit&_fields=id,parent`);
  return list.find((p) => p.parent === parentId);
}

const ordered = [...pages].sort((a, b) => (a.parent ? 1 : 0) - (b.parent ? 1 : 0));
let frontId = null;
for (const p of ordered) {
  const parentId = p.parent ? byPath[p.parent] : 0;
  const body = {
    title: p.title,
    slug: p.slug,
    parent: parentId,
    status: 'publish',
    template: p.template || '',
    content: resolve(p.content),
    excerpt: p.description,
    meta: { cc_description: p.description },
  };
  const existing = await findPage(p.slug, parentId);
  const saved = existing
    ? await api(`/wp/v2/pages/${existing.id}`, { method: 'POST', body: JSON.stringify(body) })
    : await api('/wp/v2/pages', { method: 'POST', body: JSON.stringify(body) });
  byPath[pathOf(p)] = saved.id;
  if (p.front) frontId = saved.id;
  console.log(`  ${existing ? 'updated' : 'created'} ${pathOf(p).padEnd(22)} #${saved.id}  ${saved.link}`);
}

if (frontId) {
  await api('/wp/v2/settings', { method: 'POST', body: JSON.stringify({ show_on_front: 'page', page_on_front: frontId }) });
  console.log(`  front page → #${frontId}`);
}
console.log('done');

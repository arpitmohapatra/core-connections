# WordPress version

The static site, rebuilt as a WordPress theme so clinic staff can edit content.

- `themes/cc-clinic/`: the theme. The header, footer, colours and motion are code. Page
  content is ordinary block-editor content. Clinic details (phone, hours, booking link…)
  are in **Appearance → Customize → Clinic details**.
- `tools/`: scripts that move the static pages into WordPress.

## Local development

Needs Docker and Node 20.

```sh
cd wordpress
npx @wordpress/env@12 start          # http://localhost:8888 (admin / password)
tools/sync-assets.sh                  # copy css/, js/, logos from the static site into the theme
cd tools && npm install
node convert.mjs                      # static pages → build/pages.json (+ content-utilities.css)
node push.mjs local                   # photos + pages → local WordPress
python3 -m http.server 8090 --directory ../.. &   # serve the static site for comparison
node verify.mjs                       # editor validity + output vs static + screenshots
node hover-check.mjs                  # no link turns invisible on hover
node sanity.mjs                       # links, anchors, images, fonts, console errors, phone menu, overflow
```

## How the content stays faithful

`convert.mjs` builds blocks with WordPress's own block API inside the editor, so every
block is valid. The design's markup that blocks can't store directly is marked with
classes (`cc-unwrap`, `cc-tag-*`, `cc-role-list`, link cards with `cc-hoist`).
`themes/cc-clinic/inc/blocks.php` turns them back into the original markup on output.
Logos, inline SVG art, map iframes and a few icon links stay as Custom HTML blocks.

## Deploying

`node push.mjs staging` pushes to the site named by `staging_site`, `staging_username`
and `staging_app_password` in `~/.config/core-connections/wp-access.txt`. Install and
activate the theme there first: zip `themes/cc-clinic`, then upload it in
Appearance → Themes. The WordPress API can't upload themes. The script refuses to
target the live site.

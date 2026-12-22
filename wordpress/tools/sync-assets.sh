#!/bin/bash
# Copy the static site's CSS, JS and logos into the theme. Run after changing them at the repo root.
set -e
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
T="$ROOT/wordpress/themes/cc-clinic/assets"
mkdir -p "$T/css" "$T/js" "$T/images/pessary"
cp "$ROOT"/css/style.css "$ROOT"/css/pessary.css "$ROOT"/css/splash.css "$T/css/"
cp "$ROOT"/js/main.js "$ROOT"/js/brand-motion.js "$T/js/"
cp "$ROOT"/pessary/pessary.js "$T/js/"
cp "$ROOT"/images/*.svg "$T/images/"
cp "$ROOT"/favicon.svg "$ROOT"/apple-touch-icon.png "$T/images/"
cp "$ROOT"/pessary/*.svg "$ROOT"/pessary/*.png "$T/images/pessary/"
echo "synced into $T"
mkdir -p "$T/images" && cp "$ROOT"/images/clinic-room.jpg "$T/images/" && sed -i "" "s#../images/clinic-room.jpg#../images/clinic-room.jpg#" "$T/css/splash.css"

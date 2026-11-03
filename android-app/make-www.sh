#!/usr/bin/env bash
# Build the trimmed web bundle for the APK from the deployable dist/.
# Bundles the app + question images + lesson figures (offline); the large book
# PDFs/scans/reader open from the hosted site to keep the APK small.
set -e
APP="$(cd "$(dirname "$0")/../outputs/driving-theory" && pwd)"
HERE="$(cd "$(dirname "$0")" && pwd)"
HOST="https://drive-theory-practice.vercel.app"
( cd "$APP" && npm run build )
rm -rf "$HERE/www"; mkdir "$HERE/www"; cp -r "$APP/dist/"* "$HERE/www/"
( cd "$HERE/www/books" && rm -f driving-manual-*.pdf driving-manual-*.docx reader-data.json figure-manifest.json reader.html reader.js reader.css && rm -rf scans )
sed -i "s#books/driving-manual#$HOST/books/driving-manual#g; s#books/reader.html#$HOST/books/reader.html#g" "$HERE/www/books.js"
grep -rl "books/reader.html" "$HERE/www" --include=*.js | xargs -r sed -i "s#books/reader.html#$HOST/books/reader.html#g"
echo "www ready: $(du -sh "$HERE/www" | cut -f1)"

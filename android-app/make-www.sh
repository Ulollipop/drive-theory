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
# Portable in-place edit (GNU sed -i and BSD/macOS sed -i differ), so rewrite via temp file.
rewrite() { # rewrite <sed-script> <file>
  sed "$1" "$2" > "$2.tmp" && mv "$2.tmp" "$2"
}
rewrite "s#books/driving-manual#$HOST/books/driving-manual#g; s#books/reader.html#$HOST/books/reader.html#g" "$HERE/www/books.js"
while IFS= read -r f; do
  [ -n "$f" ] && rewrite "s#books/reader.html#$HOST/books/reader.html#g" "$f"
done < <(grep -rl "books/reader.html" "$HERE/www" --include=*.js || true)
echo "www ready: $(du -sh "$HERE/www" | cut -f1)"

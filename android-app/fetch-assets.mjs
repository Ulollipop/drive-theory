// Pull the files that the public repo intentionally excludes (question images, the
// learning-content book figures, and the public Supabase config) from the LIVE site,
// so a clean CI clone can build a complete offline bundle. Personal-use only.
// No deps; Node 18+ (global fetch).
import fs from "node:fs";
import path from "node:path";

const HOST = process.env.DRIVE_HOST || "https://drive-theory-practice.vercel.app";
const APP = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "../outputs/driving-theory");
const ASSETS = path.join(APP, "assets");

async function get(url, dest) {
  if (fs.existsSync(dest)) return "skip";
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`);
  const buf = Buffer.from(await r.arrayBuffer());
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, buf);
  return "ok";
}

// Download a de-duplicated list of site-relative paths, logging progress.
async function getMany(label, relPaths) {
  console.log(`${label}: ${relPaths.length} referenced`);
  let ok = 0, skip = 0, fail = 0;
  for (let i = 0; i < relPaths.length; i++) {
    const rel = relPaths[i];
    try {
      const r = await get(`${HOST}/${rel}`, path.join(APP, rel));
      r === "ok" ? ok++ : skip++;
    } catch (e) { fail++; console.error("  FAIL", rel, String(e)); }
    if ((i + 1) % 100 === 0) console.log(`  ...${i + 1}/${relPaths.length}`);
  }
  console.log(`${label}: downloaded ${ok}, already present ${skip}, failed ${fail}`);
  return fail;
}

// 1) public-config.js (safe publishable Supabase config, served by the site)
const cfg = path.join(APP, "public-config.js");
if (!fs.existsSync(cfg)) {
  await get(`${HOST}/public-config.js`, cfg);
  console.log("public-config.js: downloaded");
} else {
  console.log("public-config.js: present");
}

// Read every app script once so we can scan for referenced media paths.
const jsText = fs.readdirSync(APP)
  .filter(f => f.endsWith(".js"))
  .map(f => { try { return fs.readFileSync(path.join(APP, f), "utf8"); } catch { return ""; } })
  .join("\n");

let totalFail = 0;

// 2) question images referenced by data.js (and any other script)
const assetFiles = [...new Set([...jsText.matchAll(/assets\/([A-Za-z0-9._-]+\.(?:webp|png|jpg|jpeg))/g)].map(m => `assets/${m[1]}`))];
fs.mkdirSync(ASSETS, { recursive: true });
totalFail += await getMany("assets", assetFiles);

// 3) learning-content book figures (books/figures/*) required by verify-learning-content.cjs
const figureFiles = [...new Set([...jsText.matchAll(/books\/figures\/[A-Za-z0-9._/-]+\.(?:webp|png|jpg|jpeg)/g)].map(m => m[0]))];
totalFail += await getMany("book figures", figureFiles);

// 4) book reader metadata (small JSON the reader + figures use offline); best-effort
for (const rel of ["books/reader-data.json", "books/figure-manifest.json"]) {
  try {
    const r = await get(`${HOST}/${rel}`, path.join(APP, rel));
    console.log(`${rel}: ${r === "ok" ? "downloaded" : "present"}`);
  } catch (e) { console.warn(`${rel}: skipped (${String(e)})`); }
}

if (totalFail) process.exit(1);

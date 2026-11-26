// Pull the files that the public repo intentionally excludes (question images +
// the public Supabase config) from the LIVE site, so a clean CI clone can build a
// complete offline bundle. Personal-use only. No deps; Node 18+ (global fetch).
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

// 1) public-config.js (safe publishable Supabase config, served by the site)
const cfg = path.join(APP, "public-config.js");
if (!fs.existsSync(cfg)) {
  await get(`${HOST}/public-config.js`, cfg);
  console.log("public-config.js: downloaded");
} else {
  console.log("public-config.js: present");
}

// 2) question images referenced by data.js
const data = fs.readFileSync(path.join(APP, "data.js"), "utf8");
const files = [...new Set([...data.matchAll(/assets\/([A-Za-z0-9._-]+\.(?:webp|png|jpg|jpeg))/g)].map(m => m[1]))];
console.log(`assets referenced: ${files.length}`);
fs.mkdirSync(ASSETS, { recursive: true });
let ok = 0, skip = 0, fail = 0;
for (let i = 0; i < files.length; i++) {
  const f = files[i];
  try {
    const r = await get(`${HOST}/assets/${f}`, path.join(ASSETS, f));
    r === "ok" ? ok++ : skip++;
  } catch (e) { fail++; console.error("  FAIL", f, String(e)); }
  if ((i + 1) % 100 === 0) console.log(`  ...${i + 1}/${files.length}`);
}
console.log(`assets: downloaded ${ok}, already present ${skip}, failed ${fail}`);
if (fail) process.exit(1);

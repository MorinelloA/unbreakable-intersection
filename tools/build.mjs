// Builds the page into dist/, as Cloudflare serves it: node tools/build.mjs
//
// It takes only the files that the page loads, and puts in the numbers and the quotes from evidence/. It fails
// if the JavaScript model got in, if an engine isn't the recorded one, or if the text promises too much. A build
// that fails leaves the last one as it was.
import { mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { pageFiles, publishedRelease } from "./lib/page.mjs";

const project = resolve(import.meta.dirname, "..");
const [fresh, dist] = [join(project, "out/page"), join(project, "dist")];

/** The path on tonyt908.com. */
const BASE = "intersection";

const POLICY = [
  "default-src 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",
  ...["style-src", "img-src", "font-src", "connect-src", "worker-src"].map(
    (kind) => `${kind} 'self'`,
  ),
  ...["base-uri", "form-action", "frame-ancestors"].map((kind) => `${kind} 'none'`),
].join("; ");

const CACHE = "Cache-Control: public, max-age=0, must-revalidate";

/** The kinds of file that gain from compression. */
const COMPRESSED = ["mjs", "css", "wasm"]
  .map((kind) => `/${BASE}/*.${kind}\n  ! Cache-Control\n  ${CACHE}\n`)
  .join("");

// Cloudflare adds a script that counts visitors to any HTML it may transform, so everything here says it may not.
// That covers addresses that don't exist, which get a page too. It also turns off compression, so the files that
// gain from that take it back.
const HEADERS = `/${BASE}/*
  Content-Security-Policy: ${POLICY}
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  ${CACHE}, no-transform
${COMPRESSED}`;

/**
 * Puts the new page where the old one was. Windows can refuse that for a moment, while another program has one of
 * the files open.
 */
async function swapIn() {
  for (let triesLeft = 20; ; triesLeft--) {
    try {
      rmSync(dist, { recursive: true, force: true });
      renameSync(fresh, dist);
      return;
    } catch (error) {
      if (triesLeft === 0) throw error;
      await pause(100);
    }
  }
}

const site = join(project, "site");
const files = await pageFiles(site, publishedRelease(site, join(project, "release")));

rmSync(fresh, { recursive: true, force: true });
for (const [name, data] of files) {
  const file = join(fresh, BASE, name);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, data);
}
writeFileSync(join(fresh, "_headers"), HEADERS);
await swapIn();

const size = [...files.values()].reduce((sum, data) => sum + Buffer.byteLength(data), 0);
console.log(`${files.size} files in dist/${BASE}, ${Math.round(size / 1024)} KB.`);

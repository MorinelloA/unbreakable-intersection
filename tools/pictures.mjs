// Makes the pictures that other sites and phones show for the page: node tools/pictures.mjs
//
// It needs a running preview (npm run preview). The picture for links is the page itself, stopped just after the
// first crash of the replay.
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const site = resolve(import.meta.dirname, "../site");
const PAGE = "http://localhost:4173/intersection/";
const FRAME = 20;
/** How long after the crash its star is at its biggest, in milliseconds. */
const STAR = 200;

const browser = await chromium.launch();

const wide = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await wide.clock.install({ time: 0 });
await wide.goto(PAGE);
await wide.locator("#cover").waitFor({ state: "hidden" });
await wide.getByRole("button", { name: "Replay the crash" }).click();
await wide.clock.pauseAt(60_000);
while ((await wide.locator("#twin-crashes").textContent()) === "0") await wide.clock.runFor(FRAME);
await wide.clock.runFor(STAR);
await wide.screenshot({ path: join(site, "og.png") });

const icon = await browser.newPage({ viewport: { width: 180, height: 180 } });
// A phone cuts the corners itself.
const square = readFileSync(join(site, "icon.svg"), "utf8").replace(' rx="14"', "");
await icon.setContent(`<style>body { margin: 0 }</style>${square}`);
await icon.screenshot({ path: join(site, "apple-touch-icon.png") });

await browser.close();
console.log("site/og.png and site/apple-touch-icon.png are new.");

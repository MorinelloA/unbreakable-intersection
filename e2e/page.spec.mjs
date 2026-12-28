import { pageHtml } from "../tools/lib/page.mjs";
import {
  drawFrames,
  expect,
  expectNoViolations,
  open,
  picture,
  playButton,
  setPace,
  status,
  test,
  useController,
} from "./helpers.mjs";

/** @typedef {import("@playwright/test").Page} Page */

/** @param {Page} page */
async function expectToFit(page) {
  const [content, screen] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ]);
  expect(content).toBeLessThanOrEqual(screen ?? 0);
}

test("every state of the page passes an accessibility scan", async ({ page }) => {
  await open(page);
  await expectNoViolations(page);
  await useController(page, "Twin");
  await setPace(page, "4×");
  await page.getByRole("button", { name: "Send everything" }).click();
  await page.getByRole("button", { name: "Check every case" }).click();
  await expect(page.locator("#twin-verdict")).toHaveText(/^Broke a rule/, { timeout: 45_000 });
  await expectNoViolations(page);
  await page.getByRole("button", { name: "Replay the crash" }).click();
  await expect(status(page)).toHaveText(/^Crash on the twin!/, { timeout: 15_000 });
  await expectNoViolations(page);
});

test("the version for after the release passes one too, and fits", async ({ page }) => {
  const release = { address: "https://example.test/release", checksum: "ab".repeat(32) };
  const body = pageHtml("site", { cases: 6_603_264, states: 12_897, release });
  await page.route("**/intersection/", (route) =>
    route.fulfill({ body, contentType: "text/html" }),
  );
  await open(page);
  await expect(page.getByRole("heading", { name: "Verify it yourself" })).toBeVisible();
  await expectToFit(page);
  await expectNoViolations(page);
});

test("fits a small phone, with every button big enough for a thumb", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page);
  await expectToFit(page);
  const small = await page.locator("button, .plate, .pace label").evaluateAll((buttons) =>
    buttons
      .map((button) => ({ text: button.textContent, box: button.getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0 && (box.width < 44 || box.height < 44))
      .map(({ text, box }) => `${text}: ${box.width} by ${box.height}`),
  );
  expect(small).toEqual([]);
});

/** @param {Page} page */
async function expectNoScrolling(page) {
  await expect(page.locator("#board")).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: "Send everything" })).toBeInViewport({ ratio: 1 });
}

test("shows the board and the red button without scrolling", async ({ page }) => {
  await open(page);
  await expectNoScrolling(page);
});

for (const [device, width, height] of /** @type {const} */ ([
  ["a phone on its side", 844, 390],
  ["a tablet", 768, 1024],
  ["a small laptop", 1280, 640],
])) {
  test(`does so on ${device} too @once`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    await expectNoScrolling(page);
  });
}

test("works from the keyboard alone, and always shows where it is", async ({ page }) => {
  await open(page);
  await page.locator("#plate-proved").focus();
  await page.keyboard.press("ArrowRight");
  await expect(status(page)).toHaveText(/^The twin runs the lights now/);
  await page.keyboard.press("ArrowLeft");
  await expect(status(page)).toHaveText(/^The proved controller runs the lights now/);
  /** @type {string[]} */
  const reached = [];
  for (let press = 0; press < 18; press++) {
    await page.keyboard.press("Tab");
    const { name, hasRing } = await page.evaluate(() => {
      const element = document.activeElement;
      const shown = element?.closest("label") ?? element ?? document.body;
      const { outlineStyle, outlineWidth } = getComputedStyle(shown);
      const hasRing = outlineStyle !== "none" && Number.parseFloat(outlineWidth) >= 2;
      return { name: shown.textContent.trim().replaceAll(/\s+/g, " "), hasRing };
    });
    expect(hasRing, `a ring around ${name}`).toBe(true);
    reached.push(name);
  }
  expect(reached).toEqual(
    [
      ...["N Send a car from the north", "E Send a car from the east"],
      ...["S Send a car from the south", "W Send a car from the west"],
      ...["north", "east", "south", "west"].map((side) => `Send a siren from the ${side}`),
      ...["north-east", "south-east", "south-west", "north-west"].map(
        (corner) => `Press the walk button on the ${corner} corner`,
      ),
      ...["Send everything", "Pause", "Step", "1×", "Replay the crash", "Check every case"],
    ].slice(0, 18),
  );
  await playButton(page, "Pause").focus();
  await page.keyboard.press("Space");
  await expect(playButton(page, "Play")).toBeFocused();
  await page.getByRole("button", { name: "Send a car from the east" }).focus();
  await page.keyboard.press("Enter");
  await expect(status(page)).toHaveText(/^A car is coming from the east\./);
});

test("shows the link past the top of the page only to someone who tabs to it", async ({ page }) => {
  await open(page);
  const link = page.getByRole("link", { name: "Skip to the intersection" });
  const isOnTop = () =>
    link.evaluate((element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return document.elementFromPoint(x + width / 2, y + height / 2) === element;
    });
  expect(await isOnTop()).toBe(false);
  await link.focus();
  expect(await isOnTop()).toBe(true);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#board$/);
  await expect(page.locator("#board")).toBeInViewport();
});

test("keeps still for someone who asked for less motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await expect(status(page)).toHaveText(/^Paused, because you asked for less motion/);
  await expect(playButton(page, "Play")).toBeVisible();
  // The road is open a moment before it's drawn for the first time.
  await drawFrames(page, 2);
  const before = await picture(page);
  await drawFrames(page, 40);
  expect(await picture(page)).toBe(before);
  await expect(async () => {
    await page.getByRole("button", { name: "Step" }).click();
    expect(await picture(page)).not.toBe(before);
  }).toPass();
  await expectNoViolations(page);
  // When it plays, the picture changes once a second.
  await playButton(page, "Play").click();
  const pictures = new Set();
  const until = Date.now() + 2500;
  while (Date.now() < until) pictures.add(await picture(page));
  expect(pictures.size).toBeGreaterThan(1);
  expect(pictures.size).toBeLessThanOrEqual(4);
});

test.describe("without a working controller", () => {
  test.use({ mayFail: true });

  test("the road stays closed until a second try finds it", async ({ page }) => {
    await page.route("**/twin.wasm", (route) => route.fulfill({ status: 404 }));
    await page.goto("./");
    const cover = page.locator("#cover");
    await expect(cover).toContainText("The road is closed, because a controller isn't working.");
    await expect(cover).toContainText("twin.wasm didn't load (404)");
    await expectNoViolations(page);
    await page.unroute("**/twin.wasm");
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(cover).toBeHidden();
  });

  test("a script that's missing doesn't leave anyone waiting @once", async ({ page }) => {
    await page.route("**/player.mjs", (route) => route.fulfill({ status: 404 }));
    await page.goto("./");
    const advice = page.getByText("Still nothing? Reload the page.");
    await expect(advice).toBeHidden();
    await expect(advice).toBeVisible({ timeout: 10_000 });
    await expectNoViolations(page);
  });

  test("nothing else runs the lights if the file is broken", async ({ page }) => {
    await page.route("**/proved.wasm", (route) => route.fulfill({ body: "not an engine" }));
    await page.goto("./");
    await expect(page.locator("#cover")).toContainText("The road is closed");
    await expect(page.locator("#proved-through")).toHaveText("0 cars");
  });
});

test("the server sends the right headers and addresses @once", async ({ request }) => {
  const html = await request.get("./");
  expect(html.headers()["content-security-policy"]).toContain("default-src 'none'");
  expect(html.headers()["x-content-type-options"]).toBe("nosniff");
  const module = await request.get("./app/main.mjs");
  expect(module.headers()["content-type"]).toContain("text/javascript");
  const short = await request.get("../intersection");
  expect(short.url()).toMatch(/\/intersection\/$/);
  expect(await short.text()).toBe(await html.text());
});

test("Cloudflare may not add to any page, and may compress the rest @once", async ({ request }) => {
  /** @param {string} address */
  const cacheControl = async (address) => (await request.get(address)).headers()["cache-control"];
  for (const page of ["./", "./nothing/here"]) {
    expect(await cacheControl(page), page).toContain("no-transform");
  }
  for (const file of ["./app/main.mjs", "./page.css", "./engines/proved.wasm"]) {
    expect(await cacheControl(file), file).toBe("public, max-age=0, must-revalidate");
  }
});

test.describe("an address that doesn't exist", () => {
  test.use({ mayFail: true });

  test("leads back to the page @once", async ({ page }) => {
    const answer = await page.goto("./nothing/here");
    expect(answer?.status()).toBe(404);
    await expectNoViolations(page);
    await page.getByRole("link", { name: "Back to the intersection" }).click();
    await expect(page.locator("#cover")).toBeHidden();
  });
});

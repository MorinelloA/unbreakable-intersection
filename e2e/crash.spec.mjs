import { expect, open, playButton, setPace, status, test, useController } from "./helpers.mjs";

test("a visitor can crash the twin by hand", async ({ page }) => {
  await open(page);
  await setPace(page, "4×");
  await useController(page, "Twin");
  await expect(status(page)).toHaveText(/^The twin runs the lights now/);
  await expect(async () => {
    await page.getByRole("button", { name: "Send everything" }).click();
    await expect(page.locator("#twin-crashes")).not.toHaveText("0", { timeout: 3000 });
  }).toPass({ timeout: 45_000 });
  await expect(status(page)).toHaveText(/^Crash on the twin! .+ went from green to red/);
  await expect(page.locator("#proved-crashes")).toHaveText("0");
});

test("the same presses don't crash the proved controller", async ({ page }) => {
  await open(page);
  await setPace(page, "4×");
  const everything = page.getByRole("button", { name: "Send everything" });
  const next = "No crash. Now switch to the twin and do the same.";
  await expect(async () => {
    await everything.click();
    await expect(status(page)).toHaveText(next, { timeout: 2000 });
  }).toPass({ timeout: 30_000 });
  await expect(page.locator("#proved-crashes")).toHaveText("0");
  await expect(page.locator("#proved-through")).not.toHaveText("0 cars");
});

test("the replay crashes the twin, and not the proved controller", async ({ page }) => {
  await open(page);
  await setPace(page, "4×");
  await page.getByRole("button", { name: "Replay the crash" }).click();
  await expect(status(page)).toHaveText(/^First the twin\./);
  await expect(page.getByRole("radio", { name: "Twin" })).toBeChecked();
  await expect(page.getByRole("button", { name: "Stop the replay" })).toBeVisible();
  await expect(status(page)).toHaveText(/^Crash on the twin!/, { timeout: 15_000 });
  await expect(status(page)).toHaveText(/^Now the proved controller/, { timeout: 15_000 });
  await expect(status(page)).toHaveText(
    "Same cars, same sirens: 2 crashes on the twin, none on the proved controller.",
    { timeout: 30_000 },
  );
  await expect(page.locator("#twin-crashes")).toHaveText("2");
  await expect(page.locator("#proved-crashes")).toHaveText("0");
  // The replay sends eight, and then the usual traffic is back.
  await expect(page.locator("#proved-through")).toHaveText(/^(?:[89]|\d\d+) cars$/);
});

test("a tap on each kind of button sends one", async ({ page, hasTouch }) => {
  await open(page);
  await playButton(page, "Pause").click();
  for (const name of [
    "Send a car from the west",
    "Send a siren from the south",
    "Press the walk button on the north-east corner",
  ]) {
    const button = page.getByRole("button", { name });
    await (hasTouch ? button.tap() : button.click());
    await expect(status(page)).toHaveText(/Press Play or Step to see it\.$/);
  }
  await expect(page.locator(".siren-2")).toHaveAttribute("data-lit", "");
});

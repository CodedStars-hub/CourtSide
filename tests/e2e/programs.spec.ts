import { expect, test } from "@playwright/test";

const program = "Social Winter of Code Season 7";

test.beforeEach(async ({ page }) => {
  await page.goto("/demo/programs");
});

test("shows points as an estimate, with a link to the rules", async ({ page }) => {
  const panel = page.getByRole("region", { name: program });
  await expect(panel.getByText("Estimate. The official leaderboard decides.")).toBeVisible();
  await expect(panel.getByRole("progressbar", { name: /Certificate/ })).toBeVisible();
  await expect(panel.getByRole("link", { name: "Official rules" })).toBeVisible();
  await expect(panel.getByText(/Last checked on/)).toBeVisible();
  await expect(panel.getByText("Could earn 30 points")).toBeVisible();
});

test("leaves and joins, and remembers it", async ({ page }) => {
  await page.getByRole("button", { name: `Leave ${program}` }).click();
  await expect(page.getByRole("button", { name: `Join ${program}` })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your pull requests" })).toBeHidden();

  await page.reload();
  await page.getByRole("button", { name: `Join ${program}` }).click();
  await expect(page.getByRole("heading", { name: "Your pull requests" })).toBeVisible();
});

test("finds a pull request, adds it by hand and undoes it", async ({ page }) => {
  await page.getByText("Add a pull request by hand").click();
  await page
    .getByRole("searchbox", { name: "Find one of your pull requests" })
    .fill("progress bar");
  await page.getByRole("button", { name: "Add: Add a progress bar" }).click();

  const entry = page.getByRole("heading", { name: "Add a progress bar" });
  await expect(entry).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your pull requests" })).toBeFocused();

  await page.getByRole("button", { name: "Undo adding: Add a progress bar" }).click();
  await expect(entry).toBeHidden();
});

test("says what is missing on a pull request", async ({ page }) => {
  await page.getByText("Add a pull request by hand").click();
  await page.getByRole("searchbox").fill("color theme");
  await page.getByRole("button", { name: "Add: Add a color theme option" }).click();
  await expect(page.getByText(/^Ask a maintainer to add the SWoC27 label/)).toBeVisible();
});

test("explains an empty list", async ({ page }) => {
  const undo = page.getByRole("button", { name: /^Undo adding/ });
  await expect(undo.first()).toBeEnabled();
  for (let left = await undo.count(); left > 0; left--) {
    await undo.first().click();
    await expect(undo).toHaveCount(left - 1);
  }
  await expect(page.getByText(/Nothing here yet/)).toBeVisible();
  await expect(page.getByText(/Add it by hand below/)).toBeVisible();
});

test("does not scroll sideways", async ({ page }) => {
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(extra).toBe(0);
});

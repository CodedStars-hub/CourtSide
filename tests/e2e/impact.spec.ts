import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/demo/impact");
});

test("shows totals, the split and own projects apart", async ({ page }) => {
  await expect(page.getByRole("heading", { name: "Impact", level: 1 })).toBeVisible();
  await expect(page.getByText("merged pull requests", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "example-labs" })).toBeVisible();
  await expect(page.getByRole("link", { name: "example-labs/flashkv" })).toBeVisible();

  const own = page.getByRole("region", { name: "In your own projects" });
  await expect(own.getByText(/not counted above/)).toBeVisible();
  await expect(own.getByRole("link", { name: "octo-student/study-timer" })).toBeVisible();
});

test("the monthly chart has a table with the same numbers", async ({ page }) => {
  const months = page.getByRole("region", { name: "Merges by month" });
  await expect(months.getByRole("img", { name: /merged pull request/ })).toBeVisible();

  await months.getByText("See every month as a table").click();
  const cells = months.getByRole("table").getByRole("cell");
  await expect(cells.first()).toBeVisible();
  const counts = (await cells.allTextContents()).map(Number);
  const total = counts.reduce((sum, count) => sum + count, 0);
  await expect(page.locator("dd").first()).toHaveText(String(total));
});

test("can show another year", async ({ page }) => {
  const months = page.getByRole("region", { name: "Merges by month" });
  const picker = months.getByRole("combobox", { name: "Show" });
  const year = await picker.getByRole("option").nth(1).textContent();
  await picker.selectOption(year!);
  await expect(months.getByRole("img", { name: new RegExp(`January ${year}`) })).toBeVisible();
});

test("does not scroll sideways", async ({ page }) => {
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(extra).toBe(0);
});

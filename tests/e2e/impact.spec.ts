import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/demo/impact");
});

test("shows totals, every project, and own projects apart", async ({ page }) => {
  await expect(page.getByRole("heading", { name: "Impact", level: 1 })).toBeVisible();
  const projects = page.getByRole("region", { name: "By project" }).getByRole("listitem");
  await expect(projects.first()).toBeVisible();
  const [merges, count] = await page.locator("dd").allTextContents();
  await expect(projects).toHaveCount(Number(count));
  const numbers = (await projects.allTextContents()).map((text) => Number(text.match(/\d+/)));
  expect(numbers.reduce((sum, number) => sum + number, 0)).toBe(Number(merges));

  const own = page.getByRole("region", { name: "Your own projects" });
  await expect(own.getByText(/not in the total/)).toBeVisible();
  await expect(own.getByRole("link", { name: /study-timer/ })).toBeVisible();
});

test("a project opens its finished contributions", async ({ page }) => {
  await page.getByRole("link", { name: /flashkv/ }).click();
  await expect(page).toHaveURL(/contributions\?stage=done&project=example-labs%2Fflashkv/);
  await expect(page.getByRole("heading", { name: "Add an install guide" })).toBeVisible();
});

test("copies a summary", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy summary" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toMatch(/^Open source: \d+ pull requests merged in \d+ projects/);
});

test("the monthly chart has a table with the same numbers", async ({ page }) => {
  const months = page.getByRole("region", { name: "Merged each month" });
  await expect(months.getByRole("img", { name: /merged pull request/ })).toBeVisible();

  await months.getByText("See the numbers as a table").click();
  const cells = months.getByRole("table").getByRole("cell");
  await expect(cells.first()).toBeVisible();
  const counts = (await cells.allTextContents()).map(Number);
  const total = counts.reduce((sum, count) => sum + count, 0);
  await expect(page.locator("dd").first()).toHaveText(String(total));
});

test("can show another year", async ({ page }) => {
  const months = page.getByRole("region", { name: "Merged each month" });
  const picker = months.getByRole("combobox", { name: "Months to show" });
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

import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/demo/impact");
});

test("counts open source and my own projects apart", async ({ page }) => {
  await expect(page.getByRole("heading", { name: "Merged PRs", level: 1 })).toBeVisible();
  const openSource = page.getByRole("region", { name: "Open source" });
  const mine = page.getByRole("region", { name: "My projects" });
  await expect(mine.getByRole("link", { name: /study-timer/ })).toBeVisible();
  const numbers = (await openSource.getByRole("listitem").allTextContents()).map((text) =>
    Number(text.match(/\d+/)),
  );
  const total = numbers.reduce((sum, number) => sum + number, 0);
  await expect(page.locator("dd")).toHaveText([String(total), "1"]);

  const scope = page.getByRole("group", { name: "Projects to show" });
  await scope.getByRole("button", { name: "Open source" }).click();
  await expect(page.locator("dd")).toHaveText([String(total), String(numbers.length)]);
  await expect(mine).toBeHidden();
  await expect(
    page.getByText("1 merged PR in your own projects is not counted here."),
  ).toBeVisible();

  // The choice is remembered on the other screens.
  await page.goto("/demo/contributions?tab=merged");
  await expect(page.getByRole("article")).toHaveCount(total);
});

test("a project opens its finished contributions", async ({ page }) => {
  await page.getByRole("link", { name: /flashkv/ }).click();
  await expect(page).toHaveURL(/contributions\?tab=merged&project=example-labs%2Fflashkv/);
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
  const [openSource, mine] = (await page.locator("dd").allTextContents()).map(Number);
  expect(total).toBe(openSource + mine);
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

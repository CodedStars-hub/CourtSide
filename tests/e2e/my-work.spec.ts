import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/demo/my-work");
});

test("My work lists open work first, then finished work", async ({ page }) => {
  await expect(page.getByRole("heading", { level: 1, name: "My work" })).toBeVisible();
  const rows = page.getByRole("list", { name: "Pull requests and issues" }).getByRole("listitem");
  await expect(rows.first()).toContainText("Your turn");

  const states = (await rows.allInnerTexts()).map((text) =>
    /^(Merged|Closed)/.test(text.trim()) ? "finished" : "open",
  );
  expect(states).toContain("finished");
  expect(states.lastIndexOf("open")).toBeLessThan(states.indexOf("finished"));
});

test("a row says what it is, whose turn it is and links to GitHub", async ({ page }) => {
  const row = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("link", { name: /^Speed up reading large files/ }) });
  await expect(row).toContainText("Their turn");
  await expect(row).toContainText("example-labs/flashkv #9");
  await expect(row).toContainText("Pull request");
  await expect(row).toContainText("Opened by me");
  await expect(row).toContainText(/Next: @sam/);
  await expect(row).toContainText("Updated 3 days ago");

  const link = row.getByRole("link", { name: /^Speed up reading large files/ });
  await expect(link).toHaveAttribute("href", "https://github.com/example-labs/flashkv/pull/9");
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
});

test("25 rows show at first, then the rest", async ({ page }) => {
  const rows = page.getByRole("list", { name: "Pull requests and issues" }).getByRole("listitem");
  await expect(rows).toHaveCount(25);
  await page.getByRole("button", { name: /^Show more/ }).click();
  await expect(rows.nth(25).getByRole("link").first()).toBeFocused();
});

test("merged work can be narrowed by date", async ({ page }) => {
  await page.getByRole("button", { name: /^Filter\b/ }).click();
  const panel = page.getByRole("dialog", { name: "Filters" });
  await panel.getByRole("checkbox", { name: /^Merged \d+$/ }).check();
  await panel.getByLabel("From", { exact: true }).fill("2000-01-01");
  await panel.getByLabel("Until", { exact: true }).fill("2000-12-31");
  await expect(page.getByRole("heading", { name: "Nothing matches these filters" })).toBeAttached();
  await expect(page).toHaveURL(/from=2000-01-01&to=2000-12-31/);
});

test("nothing scrolls sideways", async ({ page }) => {
  const extra = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(await extra()).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: /^Filter\b/ }).click();
  expect(await extra()).toBeLessThanOrEqual(0);
});

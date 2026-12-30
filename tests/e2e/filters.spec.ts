import { expect, test, type Locator, type Page } from "@playwright/test";

const rows = (page: Page) =>
  page.getByRole("list", { name: "Pull requests and issues" }).getByRole("listitem");
const chips = (page: Page) => page.getByRole("list", { name: "Active filters" });
const filterButton = (page: Page) => page.getByRole("button", { name: /^Filter\b/ });
const panel = (page: Page) => page.getByRole("dialog", { name: "Filters" });
const choice = (page: Page, name: string) =>
  panel(page).getByRole("checkbox", { name: new RegExp(`^${name} \\d+$`) });

async function openPanel(page: Page) {
  await filterButton(page).click();
  await expect(panel(page)).toBeVisible();
}

/** The number shown beside a choice. */
async function countOf(box: Locator): Promise<number> {
  const text = await box.locator("xpath=..").innerText();
  return Number(text.match(/(\d+)\s*$/)?.[1]);
}

test.describe("Filters on My work", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/demo/my-work");
    await expect(rows(page).first()).toBeVisible();
  });

  test("a fresh visit has no filters", async ({ page }) => {
    await expect(chips(page)).toBeHidden();
    await expect(page.getByRole("button", { name: /^All/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("choices in one group add up, and groups narrow each other", async ({ page }) => {
    await openPanel(page);
    const fixes = await countOf(choice(page, "Fix"));
    const replies = await countOf(choice(page, "Reply"));
    expect(fixes).toBeGreaterThan(0);
    expect(replies).toBeGreaterThan(0);

    await choice(page, "Fix").check();
    await expect(rows(page)).toHaveCount(fixes);
    await choice(page, "Reply").check();
    await expect(rows(page)).toHaveCount(fixes + replies);

    const both = await countOf(choice(page, "Changes requested"));
    expect(both).toBeGreaterThan(0);
    expect(both).toBeLessThan(fixes + replies);
    await choice(page, "Changes requested").check();
    await expect(rows(page)).toHaveCount(both);
  });

  test("choices with no results are greyed out", async ({ page }) => {
    await openPanel(page);
    await choice(page, "Fix").check();
    // Something merged never needs a fix.
    await expect(choice(page, "Merged")).toBeDisabled();
    expect(await countOf(choice(page, "Merged"))).toBe(0);
  });

  test("a chosen option can be switched off after it drops to 0", async ({ page }) => {
    await page.goto("/demo/my-work?do=Fix&progress=merged");
    await openPanel(page);
    await expect(choice(page, "Merged")).toBeEnabled();
    await choice(page, "Merged").uncheck();
    await expect(rows(page).first()).toBeVisible();
  });

  test("removing chips moves focus somewhere sensible", async ({ page }) => {
    await page.goto("/demo/my-work?do=Fix&do=Reply");
    await chips(page).getByRole("button", { name: "Remove filter: Reply" }).click();
    const lastChip = chips(page).getByRole("button", { name: "Remove filter: Fix" });
    await expect(lastChip).toBeFocused();
    await lastChip.press("Enter");
    await expect(chips(page)).toBeHidden();
    await expect(filterButton(page)).toBeFocused();
    await expect(page).toHaveURL(/\/demo\/my-work$/);
  });

  test("Clear all removes every filter and keeps the sorting", async ({ page }) => {
    await page.goto("/demo/my-work?q=input&kind=pr&do=Reply&sort=updated");
    await chips(page).getByRole("button", { name: "Clear all" }).click();
    await expect(chips(page)).toBeHidden();
    await expect(page.getByRole("searchbox", { name: "Search" })).toHaveValue("");
    await expect(page.getByRole("combobox", { name: "Sort by" })).toHaveValue("updated");
  });

  test("Back undoes the last filter, and a reload keeps the rest", async ({ page }) => {
    await page.getByRole("button", { name: /^PRs/ }).click();
    await expect(page).toHaveURL(/kind=pr/);
    await openPanel(page);
    await choice(page, "Fix").check();
    await expect(page).toHaveURL(/do=Fix/);

    await page.goBack();
    await expect(page).not.toHaveURL(/do=Fix/);
    await expect(chips(page).getByRole("button", { name: "Remove filter: PRs" })).toBeAttached();
    await expect(page.getByRole("button", { name: "Remove filter: Fix" })).toHaveCount(0);

    await page.reload();
    await expect(chips(page).getByRole("button", { name: "Remove filter: PRs" })).toBeVisible();
    await page.goBack();
    await expect(chips(page)).toBeHidden();
  });

  test("typing filters at once and adds no Back steps", async ({ page }) => {
    const before = await page.evaluate(() => window.history.length);
    const search = page.getByRole("searchbox", { name: "Search" });
    await search.pressSequentially("empty input");
    await expect(search).toHaveValue("empty input");
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page)).toContainText("Handle empty input");
    await expect(page).toHaveURL(/q=empty\+input/);
    expect(await page.evaluate(() => window.history.length)).toBe(before);
  });

  test("no matches names the filters and offers to clear them", async ({ page }) => {
    await page.getByRole("searchbox", { name: "Search" }).fill("nothing like this");
    await expect(
      page.getByRole("heading", { name: "Nothing matches these filters" }),
    ).toBeVisible();
    await expect(page.getByText("You are filtering by Search: nothing like this.")).toBeVisible();
    await expect(page.getByText(/all clear/i)).toHaveCount(0);
    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(rows(page).first()).toBeVisible();
  });

  test("the result count is announced", async ({ page }) => {
    await page.getByRole("searchbox", { name: "Search" }).fill("empty input");
    await expect(page.getByRole("status").filter({ hasText: "1 result" })).toBeAttached();
  });

  test("the project list can be searched", async ({ page }) => {
    await openPanel(page);
    await panel(page).getByRole("searchbox", { name: "Find a project" }).fill("flash");
    await expect(choice(page, "example-tools")).toHaveCount(0);
    await choice(page, "example-labs/flashkv").check();
    await expect(rows(page).first()).toContainText("example-labs/flashkv");
    await expect(rows(page).filter({ hasNotText: "example-labs/flashkv" })).toHaveCount(0);
  });

  test("More is closed until asked for", async ({ page }) => {
    await openPanel(page);
    await expect(choice(page, "Snoozed")).toBeHidden();
    await panel(page).getByText("More", { exact: true }).click();
    await expect(choice(page, "Snoozed")).toBeVisible();
  });

  test("a view can be saved, opened and deleted", async ({ page }) => {
    await openPanel(page);
    await choice(page, "Fix").check();
    await panel(page).getByRole("textbox", { name: "Name for this view" }).fill("Things to fix");
    await panel(page).getByRole("button", { name: "Save", exact: true }).click();
    await expect(panel(page).getByText("Saved “Things to fix”.")).toBeVisible();
    // Saving waits a moment, so check that it really reached the browser.
    await expect
      .poll(() => page.evaluate(() => JSON.stringify(Object.values(localStorage))))
      .toContain("Things to fix");

    await page.goto("/demo/my-work");
    await openPanel(page);
    await panel(page).getByRole("button", { name: "Things to fix", exact: true }).click();
    await expect(page).toHaveURL(/do=Fix/);
    await expect(choice(page, "Fix")).toBeChecked();

    await panel(page).getByRole("button", { name: "Delete view: Things to fix" }).click();
    await expect(panel(page).getByRole("heading", { name: "Saved views" })).toHaveCount(0);
  });

  test("the panel works by keyboard alone", async ({ page }) => {
    await filterButton(page).focus();
    await page.keyboard.press("Enter");
    await expect(panel(page)).toBeVisible();
    await choice(page, "Fix").focus();
    await page.keyboard.press("Space");
    await expect(choice(page, "Fix")).toBeChecked();
    await page.keyboard.press("Escape");
    await expect(panel(page)).toBeHidden();
    await expect(filterButton(page)).toBeFocused();
    await expect(chips(page).getByRole("button", { name: "Remove filter: Fix" })).toBeVisible();
  });
});

test("on a phone the filters are a sheet that keeps focus inside", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Wide screens show a panel in the page instead");
  await page.goto("/demo/my-work");
  await openPanel(page);

  // Chrome lets Tab reach its own toolbar (the body), but never the page behind the sheet.
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    const isBehind = await page.evaluate(() => {
      const active = document.activeElement;
      return active !== document.body && !active?.closest("dialog");
    });
    expect(isBehind).toBe(false);
  }

  await choice(page, "Fix").check();
  const show = panel(page).getByRole("button", { name: /^Show \d+ results?$/ });
  const total = Number((await show.innerText()).match(/\d+/)?.[0]);
  await show.press("Enter");
  await expect(panel(page)).toBeHidden();
  await expect(filterButton(page)).toBeFocused();
  await expect(rows(page)).toHaveCount(total);
});

test("Needs you says when a filter hides something urgent", async ({ page }) => {
  // The demo's Reply card is a Do now item, and this search does not match it.
  await page.goto("/demo/needs-you?q=weekday");
  await expect(page.getByText(/Do now items? (is|are) hidden/)).toBeVisible();
  await expect(page.getByText(/all clear/i)).toHaveCount(0);
  await page.getByRole("button", { name: /^Show (it|them)/ }).click();
  await expect(page.getByText(/Do now items? (is|are) hidden/)).toHaveCount(0);
  await expect(page.getByText("Handle empty input").first()).toBeVisible();
});

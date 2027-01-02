import { expect, test, type Page } from "@playwright/test";
import { projectColors } from "@/config/project-colors";

const cards = (page: Page) => page.getByRole("article");
const tabs = (page: Page) => page.getByRole("navigation", { name: "Kinds of work" });
const row = (page: Page, name: string) => page.getByRole("group", { name, exact: true });
const title = (page: Page) => page.getByRole("heading", { level: 1 });

async function open(page: Page, query = "") {
  await page.goto(`/demo/contributions${query}`);
  await expect(title(page)).toHaveText("Contributions");
  await expect(cards(page).first()).toBeVisible();
}

test("opens on my open pull requests, and nothing else", async ({ page }) => {
  await open(page);
  const tab = tabs(page).getByRole("link", { name: /^Open PRs/ });
  await expect(tab).toHaveAttribute("aria-current", "page");
  const count = Number((await tab.innerText()).match(/\d+/)![0]);
  await expect(cards(page)).toHaveCount(count);
  await expect(page.getByText("Your pull requests that are not merged yet.")).toBeVisible();
  // The ones that need something from me come first.
  await expect(cards(page).first()).toContainText("Needs your action");
});

test("the tabs add up to All", async ({ page }) => {
  await open(page);
  const numbers = (await tabs(page).getByRole("link").allInnerTexts()).map((text) =>
    Number(text.match(/\d+/)![0]),
  );
  expect(numbers.slice(0, -1).reduce((a, b) => a + b)).toBe(numbers.at(-1));
});

test("merged work is grouped by project, and a project opens in one press", async ({ page }) => {
  await open(page, "?tab=merged");
  await expect(page.getByRole("region", { name: "example-docs/handbook" })).toBeVisible();
  await row(page, "Project")
    .getByRole("button", { name: /^handbook/ })
    .click();
  await expect(cards(page)).toHaveCount(2);
  for (const text of await cards(page).allInnerTexts()) expect(text).toContain("handbook");
  await expect(page).toHaveURL(/project=/);
  await page.reload();
  await expect(cards(page)).toHaveCount(2);
});

test("a filter's number is what it shows, and another tab opens without it", async ({ page }) => {
  await open(page);
  const step = row(page, "Next step").getByRole("button", { name: /^Waiting for others/ });
  const count = Number((await step.innerText()).match(/\d+/)![0]);
  await step.click();
  await expect(cards(page)).toHaveCount(count);
  for (const text of await cards(page).allInnerTexts())
    expect(text).toContain("Waiting for others");

  await tabs(page)
    .getByRole("link", { name: /^Merged PRs/ })
    .click();
  await expect(page).not.toHaveURL(/step=/);
  await expect(cards(page).first()).toContainText("Merged");
});

test("more filters, and one press clears them", async ({ page }) => {
  await open(page);
  const all = await cards(page).count();
  await page.getByRole("button", { name: "More filters" }).click();
  await row(page, "Problems")
    .getByRole("button", { name: /^Failing checks/ })
    .click();
  await expect(cards(page)).not.toHaveCount(all);
  await expect(page.getByRole("button", { name: /^Remove filter Problems/ })).toBeVisible();
  await page.getByRole("button", { name: "Clear all" }).click();
  await expect(cards(page)).toHaveCount(all);
});

test("the projects to show can be switched, with a count for each", async ({ page }) => {
  await open(page, "?tab=merged");
  const scope = row(page, "Projects to show");
  const count = async (name: RegExp) =>
    Number((await scope.getByRole("button", { name }).innerText()).match(/\d+/)![0]);
  expect((await count(/^Open source/)) + (await count(/^My projects/))).toBe(
    await count(/^All projects/),
  );
  await scope.getByRole("button", { name: /^All projects/ }).click();
  await expect(page.getByRole("region", { name: /study-timer/ })).toBeVisible();
  await expect(page.getByRole("region", { name: /handbook/ })).toBeVisible();
});

test("search narrows the tab and lives in the address", async ({ page }) => {
  await open(page);
  await page.getByRole("searchbox", { name: "Search contributions" }).fill("empty");
  await expect(cards(page)).toHaveCount(1);
  await expect(page).toHaveURL(/q=empty/);
  await page.reload();
  await expect(cards(page)).toHaveCount(1);
});

test("a color chosen for a project is on all its cards, and stays", async ({ page }) => {
  await page.goto("/demo/contributions/example-labs/flashkv/6");
  await page.getByTitle("pink").click();
  await expect(page.getByRole("radio", { name: "pink" })).toBeChecked();
  await page.goto("/demo/contributions?tab=all&project=example-labs/flashkv");
  await expect(cards(page).first()).toBeVisible();
  const colors = await cards(page).evaluateAll((list) =>
    list.map((card) => getComputedStyle(card.firstElementChild!).backgroundColor),
  );
  expect(colors.length).toBeGreaterThan(1);
  const [red, green, blue] = projectColors.pink.match(/\w\w/g)!.map((hex) => parseInt(hex, 16));
  expect(new Set(colors)).toEqual(new Set([`rgb(${red}, ${green}, ${blue})`]));
});

test("no matches offers a way out", async ({ page }) => {
  await open(page);
  await page.getByRole("searchbox", { name: "Search contributions" }).fill("zzz");
  await expect(page.getByRole("heading", { name: "Nothing here matches" })).toBeVisible();
  await page.getByRole("link", { name: "Clear search and filters" }).click();
  await expect(cards(page).first()).toBeVisible();
  await expect(page.getByRole("searchbox", { name: "Search contributions" })).toHaveValue("");
});

test("a contribution has its own page, and Back returns to the same view", async ({ page }) => {
  await open(page, "?tab=open&step=waiting");
  await page.getByRole("link", { name: "Show dates in local time" }).click();
  await expect(title(page)).toHaveText("Show dates in local time");
  await expect(page.locator("main")).toContainText("ines will merge it");
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page).toHaveURL(/step=waiting/);
  await expect(page.getByRole("link", { name: "Show dates in local time" })).toBeVisible();
});

test("the page shows the comment, the steps, the path and the checks", async ({ page }) => {
  await page.goto("/demo/contributions/example-tools/logpretty/31");
  await expect(title(page)).toHaveText("Add a color theme option");
  const main = page.locator("main");
  await expect(main.getByRole("blockquote")).toContainText("Please keep the old colors");
  await expect(main).toContainText("Make the changes and push them.");
  await expect(main.getByRole("list", { name: "Progress" })).toContainText("Changes asked");
  await expect(main).toContainText("1 passed, 1 failed");
  await expect(main.getByRole("heading", { name: "Next steps after this" })).toBeVisible();
});

test("an issue's address opens the pull request that fixes it", async ({ page }) => {
  await page.goto("/demo/contributions/example-labs/flashkv/4");
  await expect(title(page)).toHaveText("Handle empty input");
});

test("an unknown address explains itself", async ({ page }) => {
  await page.goto("/demo/contributions/no/such/1");
  await expect(title(page)).toHaveText("We can't find this one");
});

test("No action needed moves it to Waiting, and back again", async ({ page }) => {
  await page.goto("/demo/contributions/example-labs/flashkv/6");
  await page.getByRole("button", { name: "No action needed from me" }).click();
  await expect(page.locator("main")).toContainText("You moved this to waiting");
  await page.getByRole("button", { name: "Move it back" }).click();
  await expect(page.locator("main")).toContainText("Reply to maya");
});

test("Remind me later survives a reload", async ({ page }) => {
  await page.goto("/demo/contributions/example-labs/flashkv/6");
  await page.getByRole("button", { name: "Remind me later" }).click();
  await page.getByRole("button", { name: "Tomorrow" }).click();
  await expect(page.getByText(/^Snoozed until/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/^Snoozed until/)).toBeVisible();
});

test("a quiet one offers a polite message to copy", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/demo/contributions/example-labs/tinyqueue/39");
  await page.getByRole("button", { name: "Copy a polite message" }).click();
  await expect(page.getByRole("button", { name: /^Copied/ })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  await expect(page.getByRole("blockquote")).toHaveText(copied);
});

import { expect, test, type Page } from "@playwright/test";

const cards = (page: Page) => page.getByRole("article");
const stages = (page: Page) => page.getByRole("navigation", { name: "Stages" });
const title = (page: Page) => page.getByRole("heading", { level: 1 });

async function open(page: Page, query = "") {
  await page.goto(`/demo/contributions${query}`);
  await expect(title(page)).toHaveText("Contributions");
  await expect(cards(page).first()).toBeVisible();
}

test("every contribution is in one stage, and the counts add up", async ({ page }) => {
  await open(page);
  const numbers = (await stages(page).getByRole("link").allInnerTexts()).map((text) =>
    Number(text.match(/\d+/)![0]),
  );
  expect(numbers.slice(0, 4).reduce((a, b) => a + b)).toBe(numbers[4]);

  for (const [index, name] of ["Your turn", "To start", "Waiting", "Done"].entries()) {
    await stages(page).getByRole("link", { name }).click();
    await expect(stages(page).getByRole("link", { name })).toHaveAttribute("aria-current", "page");
    await expect(cards(page)).toHaveCount(numbers[index]);
  }
});

test("search and filters narrow the list and live in the address", async ({ page }) => {
  await open(page, "?stage=all");
  await page.getByRole("searchbox", { name: "Search contributions" }).fill("empty");
  await expect(cards(page)).toHaveCount(1);
  await expect(page).toHaveURL(/q=empty/);
  await page.reload();
  await expect(cards(page)).toHaveCount(1);

  await page.getByRole("searchbox", { name: "Search contributions" }).fill("");
  await page.getByRole("combobox", { name: "Project" }).selectOption("example-tools/cronkit");
  await expect(page).toHaveURL(/project=/);
  for (const text of await cards(page).allInnerTexts()) expect(text).toContain("cronkit");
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
  await open(page, "?stage=waiting");
  await page.getByRole("link", { name: "Show dates in local time" }).click();
  await expect(title(page)).toHaveText("Show dates in local time");
  await expect(page.locator("main")).toContainText("ines will merge it");
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page).toHaveURL(/stage=waiting/);
  await expect(cards(page)).toHaveCount(9);
});

test("the page shows the comment, the steps, the path and the checks", async ({ page }) => {
  await page.goto("/demo/contributions/example-tools/logpretty/31");
  await expect(title(page)).toHaveText("Add a color theme option");
  const main = page.locator("main");
  await expect(main.getByRole("blockquote")).toContainText("Please keep the old colors");
  await expect(main).toContainText("Make the changes and push them.");
  await expect(main.getByRole("list", { name: "Progress" })).toContainText("Changes asked");
  await expect(main).toContainText("1 passed, 1 failed");
  await expect(main.getByRole("heading", { name: "After that" })).toBeVisible();
});

test("an issue's address opens the pull request that fixes it", async ({ page }) => {
  await page.goto("/demo/contributions/example-labs/flashkv/4");
  await expect(title(page)).toHaveText("Handle empty input");
});

test("an unknown address explains itself", async ({ page }) => {
  await page.goto("/demo/contributions/no/such/1");
  await expect(title(page)).toHaveText("We can't find this one");
});

test("Not my turn moves it to Waiting, and back again", async ({ page }) => {
  await page.goto("/demo/contributions/example-labs/flashkv/6");
  await page.getByRole("button", { name: "Not my turn" }).click();
  await expect(page.locator("main")).toContainText("You put this away");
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

import { expect, test, type Locator, type Page } from "@playwright/test";

const section = (page: Page, name: RegExp) => page.getByRole("region", { name });
const cardsIn = (page: Page, name: RegExp) => section(page, name).getByRole("article");
const tour = (page: Page) => page.getByRole("region", { name: "Quick tour" });

async function open(page: Page, query = "") {
  await page.goto(`/demo/needs-you${query}`);
  await expect(page.getByRole("heading", { name: "Needs you", level: 1 })).toBeVisible();
}

/** On screen without scrolling, and with nothing on top, such as the bottom menu. */
async function expectFullyShown(target: Locator) {
  await expect(target).toBeInViewport({ ratio: 1 });
  const isCovered = await target.evaluate((element) => {
    const { left, right, top, bottom } = element.getBoundingClientRect();
    const middle = (left + right) / 2;
    return [top + 2, bottom - 2].some(
      (y) => !element.contains(document.elementFromPoint(middle, y)),
    );
  });
  expect(isCovered).toBe(false);
}

async function openWithoutTour(page: Page, query = "") {
  await open(page, query);
  await tour(page).getByRole("button", { name: "Skip the tour" }).click();
}

for (const [name, size] of [
  ["a small phone", { width: 360, height: 740 }],
  ["a laptop", { width: 1280, height: 900 }],
] as const) {
  test(`the first card is in view on ${name}, with and without the tour`, async ({ page }) => {
    await page.setViewportSize(size);
    await open(page);
    const card = cardsIn(page, /^Do now/).first();
    await expect(tour(page)).toBeVisible();
    await expectFullyShown(card.getByRole("heading"));

    await tour(page).getByRole("button", { name: "Skip the tour" }).click();
    await expect(
      page.getByRole("img", { name: /\d+ needs? you, \d+ waiting on maintainers/ }),
    ).toBeVisible();
    await expectFullyShown(card.getByRole("heading"));
    await expectFullyShown(card.getByRole("link", { name: /^Open/ }).first());
  });
}

test("each card has one main link to the exact place on GitHub", async ({ page }) => {
  await openWithoutTour(page);
  const card = cardsIn(page, /^Do now/).filter({ hasText: "Can you add a test for empty input?" });
  const link = card.getByRole("link", { name: /Open comment/ });
  await expect(link).toHaveAttribute("href", /^https:\/\/github\.com\/.+#issuecomment-/);
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  await expect(card).toContainText("example-labs/flashkv #6");
  await expect(card).toContainText("Waiting 2 days");
});

test("explains why a card is here and how to fix it", async ({ page }) => {
  await openWithoutTour(page);
  const card = cardsIn(page, /^Do now/).first();
  const why = card.getByRole("button", { name: "Why is this here?" });
  const help = card.getByRole("button", { name: "How do I fix this?" });

  await why.click();
  await expect(why).toHaveAttribute("aria-expanded", "true");
  await help.click();
  await expect(help).toHaveAttribute("aria-expanded", "true");
  await expect(why).toHaveAttribute("aria-expanded", "false");
  await help.click();
  await expect(help).toHaveAttribute("aria-expanded", "false");
});

test("waiting cards are closed at first, and Show more reveals the rest", async ({ page }) => {
  await openWithoutTour(page);
  const waiting = section(page, /^Waiting on them/);
  await expect(waiting.getByRole("article")).toHaveCount(0);

  await waiting.getByRole("button", { name: /Waiting on them/ }).click();
  await expect(waiting.getByRole("article")).toHaveCount(5);
  await waiting.getByRole("button", { name: /Show \d more/ }).click();
  await expect(waiting.getByRole("article")).toHaveCount(8);
  // Focus moves on to the first new card.
  await expect(waiting.getByRole("listitem").nth(5)).toBeFocused();
});

test("a snoozed card can be undone, and stays hidden after a reload", async ({ page }) => {
  await openWithoutTour(page);
  const cards = cardsIn(page, /^Do now/);
  const before = await cards.count();
  const snoozeFirst = async () => {
    await cards.first().getByRole("button", { name: "Snooze" }).click();
    await cards.first().getByRole("button", { name: "Tomorrow" }).click();
  };

  await snoozeFirst();
  await expect(cards).toHaveCount(before - 1);
  await expect(page.getByText(/^Snoozed until/)).toBeVisible();
  const undo = page.getByRole("button", { name: "Undo" });
  await expect(undo).toBeFocused();
  await undo.click();
  await expect(cards).toHaveCount(before);
  await expect(
    section(page, /^Do now/)
      .getByRole("listitem")
      .first(),
  ).toBeFocused();

  await snoozeFirst();
  await page.waitForTimeout(600); // Choices are saved a moment later.
  await page.reload();
  await expect(cards).toHaveCount(before - 1);
});

test("Not my turn hides a card until it is brought back", async ({ page }) => {
  await openWithoutTour(page);
  const cards = cardsIn(page, /^Do now/);
  const before = await cards.count();
  await cards.first().getByRole("button", { name: "Not my turn" }).click();
  await expect(cards).toHaveCount(before - 1);

  await page.getByRole("button", { name: "Close this message" }).click();

  const hidden = section(page, /^Hidden by you/);
  await hidden.getByRole("button", { name: /Hidden by you/ }).click();
  await hidden.getByRole("button", { name: /Bring back/ }).click();
  await expect(cards).toHaveCount(before);
  await expect(hidden).toHaveCount(0);
});

test("copies a polite follow-up message", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openWithoutTour(page);
  const card = cardsIn(page, /^Do soon/)
    .filter({ hasText: "Follow up" })
    .first();
  await card.getByRole("button", { name: "Copy a message" }).click();
  await card.getByRole("button", { name: "Copy", exact: true }).click();
  await expect(card.getByText(/^Copied/)).toBeVisible();

  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toMatch(/^Hi/);
  await expect(card.getByRole("blockquote")).toHaveText(copied);
});

test("the tour has three steps, can be skipped with Escape, and does not come back", async ({
  page,
}) => {
  await open(page);
  await expect(tour(page)).toContainText("1 of 3");
  await tour(page).getByRole("button", { name: "Next" }).click();
  await expect(tour(page)).toContainText("2 of 3");
  await page.keyboard.press("Escape");
  await expect(tour(page)).toHaveCount(0);

  await page.waitForTimeout(600);
  await page.reload();
  await expect(cardsIn(page, /^Do now/).first()).toBeVisible();
  await expect(tour(page)).toHaveCount(0);
});

test("Escape closes the profile menu without ending the tour", async ({ page }) => {
  await open(page);
  await page.locator("header summary").click();
  await expect(page.getByRole("link", { name: "Settings" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("link", { name: "Settings" })).toBeHidden();
  await expect(tour(page)).toBeVisible();
});

test("says so when filters hide urgent cards or match nothing", async ({ page }) => {
  await openWithoutTour(page);
  await page.getByRole("searchbox", { name: "Search" }).fill("zzz-no-such-thing");
  await expect(page.getByRole("heading", { name: "Nothing matches" })).toBeVisible();
  await expect(page.getByText(/Active filters:.*zzz-no-such-thing/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "All clear" })).toHaveCount(0);

  await expect(page.getByText(/Do now items are hidden/)).toBeVisible();
  await page.getByRole("button", { name: "Show them" }).click();
  await expect(cardsIn(page, /^Do now/).first()).toBeVisible();
});

test("opens Waiting on them when only it has matches", async ({ page }) => {
  await openWithoutTour(page);
  await page.getByRole("searchbox", { name: "Search" }).fill("Speed up reading large files");
  await expect(cardsIn(page, /^Waiting on them/)).toHaveCount(1);
});

test("works with only a keyboard", async ({ page }) => {
  await openWithoutTour(page);
  const card = cardsIn(page, /^Do now/).first();
  await card.getByRole("link").first().focus();
  await page.keyboard.press("Tab");
  await expect(card.getByRole("button", { name: "Why is this here?" })).toBeFocused();

  await card.getByRole("button", { name: "Snooze" }).focus();
  await page.keyboard.press("Enter");
  await card.getByRole("button", { name: "Until something changes" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Undo" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    section(page, /^Do now/)
      .getByRole("listitem")
      .first(),
  ).toBeFocused();
});

test("fits a 360px screen without sideways scrolling, with everything open", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openWithoutTour(page);
  await page.getByRole("button", { name: /^Waiting on them/ }).click();
  for (const card of await cardsIn(page, /^Do (now|soon)/).all()) {
    await card.getByRole("button", { name: "Snooze" }).click();
  }
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(extra).toBe(0);
});

test("the chosen theme stays after a reload", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await openWithoutTour(page);
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const light = await background();

  await page.getByText("octo-student").click();
  await page.getByRole("radio", { name: "Dark" }).check();
  await expect.poll(background).not.toBe(light);
  const dark = await background();
  await page.reload();
  expect(await background()).toBe(dark);
});

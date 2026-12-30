import { expect, test, type Page } from "@playwright/test";

const card = (page: Page, title: string) =>
  page.getByRole("article").filter({ has: page.getByRole("link", { name: title }) });

async function open(page: Page) {
  await page.goto("/demo/home");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Five contributions need you");
}

test("says how many need me, and each card says what to do", async ({ page }) => {
  await open(page);
  const reply = card(page, "Handle empty input");
  await expect(reply).toContainText("flashkv");
  await expect(reply).toContainText("Waiting 2 days");
  await expect(reply).toContainText("Your turn");
  await expect(reply).toContainText("Reply to maya");
  await expect(reply.getByRole("list", { name: "Progress" })).toContainText("Review");
  const link = reply.getByRole("link", { name: /Open comment/ });
  await expect(link).toHaveAttribute("href", /^https:\/\/github\.com\/.+#issuecomment-/);
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
});

test("the first card is in view without scrolling", async ({ page }) => {
  await open(page);
  const first = page.getByRole("article").first();
  await expect(first.getByRole("heading")).toBeInViewport({ ratio: 1 });
});

test("coming back from GitHub, the card answers and moves on", async ({ page }) => {
  await open(page);
  await card(page, "Handle empty input")
    .getByRole("link", { name: /Open comment/ })
    .click();
  await expect(page.getByText("Done. Now waiting for maya.")).toBeVisible();
  // It gives its answer for a few seconds, then leaves.
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Four contributions need you", {
    timeout: 6000,
  });
  await expect(card(page, "Handle empty input")).toHaveCount(0);
});

test("doing everything ends in All clear", async ({ page }) => {
  await open(page);
  for (const left of ["Four", "Three", "Two", "One", "All clear"]) {
    await page
      .getByRole("article")
      .filter({ hasText: "Your turn" })
      .first()
      .getByRole("link", { name: /^Open .*new tab/ })
      .click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(left, { timeout: 6000 });
  }
});

test("the totals lead to the matching stage", async ({ page }) => {
  await open(page);
  await page.getByRole("link", { name: /^9 ?Waiting/ }).click();
  await expect(page).toHaveURL(/contributions\?stage=waiting/);
  await expect(page.getByRole("article")).toHaveCount(9);
});

test("search opens from any screen by keyboard", async ({ page, isMobile }) => {
  await open(page);
  if (isMobile) await page.getByRole("button", { name: "Search" }).click();
  else await page.keyboard.press("ControlOrMeta+k");
  const dialog = page.getByRole("dialog", { name: "Search your contributions" });
  await dialog.getByRole("searchbox").fill("maya empty");
  await page.keyboard.press("ArrowDown");
  await expect(dialog.getByRole("button", { name: /Handle empty input/ })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Handle empty input");
});

test("dark is the default, and another choice stays after a reload", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await open(page);
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(await background()).toBe("rgb(0, 0, 0)");
  await page.locator("header summary").click();
  await page.getByRole("radio", { name: "Light" }).check();
  await expect.poll(background).toBe("rgb(255, 255, 255)");
  await page.reload();
  expect(await background()).toBe("rgb(255, 255, 255)");
});

test("no page scrolls sideways on a 360px screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of [
    "/",
    "/privacy",
    "/demo/home",
    "/demo/contributions",
    "/demo/contributions?stage=done",
    "/demo/contributions/example-tools/logpretty/31",
    "/demo/impact",
    "/demo/programs",
    "/demo/settings",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(extra, path).toBe(0);
  }
});

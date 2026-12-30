import { expect, test, type Page } from "@playwright/test";
import { demoWork } from "@/fixtures/demo";
import type { WorkData, WorkResponse } from "@/lib/types";
import { signIn } from "./session";

/** Answers /api/work with these responses in turn, repeating the last one. */
async function answerWith(page: Page, ...answers: [number, WorkResponse][]) {
  let next = 0;
  await page.route("**/api/work*", async (route) => {
    const [status, body] = answers[Math.min(next++, answers.length - 1)];
    await route.fulfill({ status, json: body });
  });
}

const work = (extra: Partial<WorkData> = {}): WorkResponse => ({
  ok: true,
  data: { ...demoWork(new Date().toISOString()), ...extra },
});

test("signed-out visitors go to the start page", async ({ page }) => {
  await page.goto("/needs-you");
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("link", { name: "Sign in with GitHub" })).toBeVisible();
});

test("sign-in asks GitHub for no scopes", async ({ request }) => {
  const response = await request.get("/api/auth/login", { maxRedirects: 0 });
  const target = new URL(response.headers().location);
  expect(target.origin + target.pathname).toBe("https://github.com/login/oauth/authorize");
  expect(target.searchParams.has("scope")).toBe(false);
  expect(target.searchParams.get("state")).toBeTruthy();
});

test.describe("signed in", () => {
  test.beforeEach(async ({ context, baseURL }) => {
    await signIn(context, baseURL!);
  });

  test("the start page leads to Needs you, and the token never reaches the page", async ({
    page,
  }) => {
    await answerWith(page, [200, work()]);
    const response = await page.goto("/");
    await expect(page).toHaveURL("/needs-you");
    await expect(page.getByRole("heading", { name: /Do now/ })).toBeVisible();
    expect(await response!.text()).not.toContain("not-a-real-token");
    expect(await page.evaluate(() => document.cookie)).not.toContain("courtside_session");
  });

  for (const path of ["/needs-you", "/my-work", "/impact", "/programs"]) {
    test(`${path} explains each problem`, async ({ page }) => {
      await answerWith(page, [401, { ok: false, error: "signed-out" }]);
      await page.goto(path);
      await expect(page.locator('main a[href="/api/auth/login"]').first()).toBeVisible();

      await page.unroute("**/api/work*");
      await answerWith(page, [502, { ok: false, error: "github-down" }]);
      await page.goto(path);
      await expect(page.locator("main")).toContainText(/GitHub/);
      await expect(page.locator("main")).not.toContainText("All clear");

      await page.unroute("**/api/work*");
      const retryAt = new Date(Date.now() + 600_000).toISOString();
      await answerWith(page, [429, { ok: false, error: "rate-limited", retryAt }]);
      await page.goto(path);
      await expect(page.locator("main")).toContainText(/try again (after|at)|limit/i);
    });
  }

  test("a failed refresh keeps the last good cards", async ({ page }) => {
    await answerWith(page, [200, work()], [502, { ok: false, error: "github-down" }]);
    await page.goto("/needs-you");
    await expect(page.getByRole("heading", { name: /Do now/ })).toBeVisible();
    await page.getByRole("button", { name: /Refresh/ }).click();
    await expect(page.locator("main")).toContainText(/GitHub/);
    await expect(page.getByRole("heading", { name: /Do now/ })).toBeVisible();
  });

  test("another account's work is never shown under this account", async ({ page }) => {
    const other = { login: "someone-else", avatarUrl: null };
    await answerWith(page, [200, work({ me: other })]);
    let loads = 0;
    page.on("load", () => loads++);
    await page.goto("/needs-you");
    await expect.poll(() => loads).toBe(2);
    await page.waitForTimeout(500);
    expect(loads).toBe(2);
    await expect(page.getByRole("heading", { name: /Do now/ })).toHaveCount(0);
    await expect(page.locator('main a[href="/api/auth/login"]').first()).toBeVisible();
  });

  test("someone with no work sees a friendly page", async ({ page }) => {
    await answerWith(page, [200, work({ items: [] })]);
    for (const path of ["/needs-you", "/my-work", "/impact", "/programs"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.locator("main")).not.toContainText(/NaN|undefined|Infinity/);
    }
  });

  test("GitHub text is shown as plain text", async ({ page }) => {
    const data = demoWork(new Date().toISOString());
    const items = data.items.map((item) => ({
      ...item,
      title: `<img src=x onerror="document.title='hacked'">`,
    }));
    await answerWith(page, [200, work({ items })]);
    await page.goto("/my-work");
    await expect(page.getByText("<img src=x").first()).toBeVisible();
    await expect(page).not.toHaveTitle("hacked");
  });
});

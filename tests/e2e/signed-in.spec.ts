import { expect, test, type Page } from "@playwright/test";
import { daysAgo, makePr } from "@/fixtures/builders";
import { demoWork } from "@/fixtures/demo";
import type { WorkData, WorkResponse } from "@/lib/types";
import { signIn } from "./session";

/** Answers /api/work with these responses in turn, repeating the last one. */
async function answerWith(page: Page, ...answers: [number, WorkResponse][]) {
  let next = 0;
  await page.route("**/api/work*", async (route) => {
    const [status, body] = answers[Math.min(next++, answers.length - 1)];
    // Good answers are a stream with one JSON line per message. Errors are plain JSON.
    const text = body.ok
      ? `${JSON.stringify({ type: "result", mode: "full", data: body.data })}\n`
      : JSON.stringify(body);
    await route.fulfill({ status, body: text });
  });
}

const work = (extra: Partial<WorkData> = {}): WorkResponse => ({
  ok: true,
  data: { ...demoWork(new Date().toISOString()), ...extra },
});

test("signed-out visitors go to the start page", async ({ page }) => {
  await page.goto("/home");
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("link", { name: "Sign in with GitHub" })).toBeVisible();
});

test("sign-in asks GitHub for no scopes", async ({ request }) => {
  const response = await request.get("/api/auth/login", { maxRedirects: 0 });
  const target = new URL(response.headers().location);
  expect(target.origin + target.pathname).toBe("https://github.com/login/oauth/authorize");
  expect(target.searchParams.has("scope")).toBe(false);
  // People with two accounts must be able to choose.
  expect(target.searchParams.get("prompt")).toBe("select_account");
  expect(target.searchParams.get("state")).toBeTruthy();
});

test.describe("signed in", () => {
  test.beforeEach(async ({ context, baseURL }) => {
    await signIn(context, baseURL!);
  });

  test("many merges and long names fit on Home", async ({ page }) => {
    const now = new Date().toISOString();
    const items = Array.from({ length: 90 }, (_, index) =>
      makePr({
        repo: index < 85 ? "example/a-project-with-quite-a-long-name-for-a-phone" : "example/app",
        number: index + 1,
        title: "docs(readme): explain --no-docker --template <name> and every other option we have",
        state: "merged",
        mergedAt: daysAgo(1 + (index % 28), now),
        closedAt: daysAgo(1 + (index % 28), now),
      }),
    );
    await answerWith(page, [200, work({ items })]);
    await page.goto("/home");

    const merged = page.getByRole("region", { name: "Open source PRs merged in the last 30 days" });
    await expect(merged).toContainText("90");
    await expect(merged).toContainText("One square is 3 merges.");
    const changed = page.getByRole("region", { name: "Recent updates" });
    await expect(changed.getByRole("listitem")).toHaveCount(5);
    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(extra).toBe(0);
  });

  test("a busy project does not hide the others, also on a phone", async ({ page }) => {
    const now = new Date().toISOString();
    const merged = (repo: string, number: number, days: number) => {
      const at = daysAgo(days, now);
      return makePr({ repo, number, state: "merged", mergedAt: at, closedAt: at });
    };
    const items = [
      ...Array.from({ length: 40 }, (_, i) => merged("octo-student/busy", i + 1, 0.1)),
      ...Array.from({ length: 6 }, (_, i) => merged("acme/library", i + 1, 20)),
      makePr({ repo: "acme/library", number: 50 }),
    ];
    await answerWith(page, [200, work({ items })]);
    await page.goto("/contributions?tab=merged");
    const sections = page.locator("section[aria-label]");
    await expect(sections.nth(0)).toHaveAttribute("aria-label", "acme/library");
    await expect(sections.nth(1)).toHaveAttribute("aria-label", "octo-student/busy");
    await sections
      .nth(0)
      .getByRole("button", { name: /See all 6/ })
      .click();
    await expect(page.getByRole("article")).toHaveCount(6);
    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(extra).toBe(0);
  });

  test("the start page leads to Home, and the token never reaches the page", async ({ page }) => {
    await answerWith(page, [200, work()]);
    const response = await page.goto("/");
    await expect(page).toHaveURL("/home");
    await expect(
      page.getByRole("heading", { name: /contributions need your action/ }),
    ).toBeVisible();
    expect(await response!.text()).not.toContain("not-a-real-token");
    expect(await page.evaluate(() => document.cookie)).not.toContain("courtside_session");
  });

  for (const path of ["/home", "/contributions", "/impact", "/programs"]) {
    test(`${path} explains each problem`, async ({ page }) => {
      await answerWith(page, [401, { ok: false, error: "signed-out" }]);
      await page.goto(path);
      await expect(page.locator('main a[href="/api/auth/login"]').first()).toBeVisible();

      await page.unroute("**/api/work*");
      await answerWith(page, [502, { ok: false, error: "github-down" }]);
      await page.goto(path);
      await expect(page.locator("main")).toContainText(/GitHub/);
      await expect(page.locator("main")).not.toContainText("Nothing needs your action");

      await page.unroute("**/api/work*");
      const retryAt = new Date(Date.now() + 600_000).toISOString();
      await answerWith(page, [429, { ok: false, error: "rate-limited", retryAt }]);
      await page.goto(path);
      await expect(page.locator("main")).toContainText(/try again (after|at)|limit/i);
    });
  }

  test("a failed refresh keeps the last good cards", async ({ page }) => {
    await answerWith(page, [200, work()], [502, { ok: false, error: "github-down" }]);
    await page.goto("/home");
    await expect(
      page.getByRole("heading", { name: /contributions need your action/ }),
    ).toBeVisible();
    await page.getByRole("button", { name: /Refresh/ }).click();
    await expect(page.locator("main")).toContainText(/GitHub/);
    await expect(
      page.getByRole("heading", { name: /contributions need your action/ }),
    ).toBeVisible();
  });

  test("another account's work is never shown under this account", async ({ page }) => {
    const other = { login: "someone-else", avatarUrl: null };
    await answerWith(page, [200, work({ me: other })]);
    // Count requests for the page, not "load" events: a quick reload can come before the first one.
    let loads = 0;
    page.on("request", (request) => {
      if (request.isNavigationRequest()) loads++;
    });
    await page.goto("/home");
    await expect.poll(() => loads).toBe(2);
    await page.waitForTimeout(500);
    expect(loads).toBe(2);
    await expect(page.getByRole("heading", { name: /contributions need your action/ })).toHaveCount(
      0,
    );
    await expect(page.locator('main a[href="/api/auth/login"]').first()).toBeVisible();
  });

  test("someone with no work sees a friendly page", async ({ page }) => {
    await answerWith(page, [200, work({ items: [] })]);
    for (const path of ["/home", "/contributions", "/impact", "/programs"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.locator("main")).not.toContainText(/NaN|undefined|Infinity/);
    }
  });

  test("with nothing open, it says whose work this is and offers to switch", async ({ page }) => {
    const { items } = demoWork(new Date().toISOString());
    const finished = items.filter(({ state }) => state === "merged");
    await answerWith(page, [200, work({ items: finished })]);
    await page.goto("/home");
    await expect(page.locator("main")).toContainText("This is the work of octo-student");
    await expect(
      page.locator("main").getByRole("link", { name: "Switch account" }),
    ).toHaveAttribute("href", "/api/auth/login");
  });

  test("GitHub text is shown as plain text", async ({ page }) => {
    const data = demoWork(new Date().toISOString());
    const items = data.items.map((item) => ({
      ...item,
      title: `<img src=x onerror="document.title='hacked'">`,
    }));
    await answerWith(page, [200, work({ items })]);
    await page.goto("/contributions?tab=all");
    await expect(page.getByText("<img src=x").first()).toBeVisible();
    await expect(page).not.toHaveTitle("hacked");
  });

  test("after acting on GitHub, the card answers on return", async ({ page, context }) => {
    const before = demoWork(new Date().toISOString());
    const isReply = (id: string) => id === "example-labs/flashkv#6";
    // As GitHub would send it once the question has been answered.
    const after = {
      ...before,
      items: before.items.map((item) =>
        isReply(item.id)
          ? {
              ...item,
              comments: [
                ...item.comments,
                {
                  ...item.comments[0],
                  id: "my-answer",
                  author: { login: "octo-student", isBot: false },
                  isMaintainer: false,
                  body: "Done!",
                  createdAt: before.fetchedAt,
                },
              ],
            }
          : item,
      ),
    };
    await answerWith(page, [200, { ok: true, data: before }], [200, { ok: true, data: after }]);
    await context.route("https://github.com/**", (route) => route.fulfill({ body: "GitHub" }));
    await page.goto("/home");
    const card = page.getByRole("article").filter({ hasText: "Handle empty input" });
    const [github] = await Promise.all([
      context.waitForEvent("page"),
      card.getByRole("link", { name: /Open comment/ }).click(),
    ]);
    await github.close();
    await page.getByRole("button", { name: /Refresh/ }).click();
    await expect(card).toContainText("Done. Now waiting for maya.");
    await expect(card).toHaveCount(0, { timeout: 6000 });
  });

  test("Delete my data removes the saved work too", async ({ page }) => {
    await answerWith(page, [200, work()]);
    await page.goto("/settings");
    const saved = () =>
      page.evaluate(async () => {
        const [db] = (await indexedDB.databases()).filter(({ name }) =>
          name?.includes("courtside"),
        );
        if (!db?.name) return 0;
        const open = indexedDB.open(db.name);
        await new Promise((resolve) => (open.onsuccess = resolve));
        const store = "work";
        const count = open.result.transaction(store).objectStore(store).count();
        await new Promise((resolve) => (count.onsuccess = resolve));
        open.result.close();
        return count.result;
      });
    await expect.poll(saved).toBe(1);
    await page.unroute("**/api/work*");
    await page.route("**/api/work*", (route) => route.abort());
    await page.getByRole("button", { name: "Delete my data" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
    await expect.poll(saved).toBe(0);
  });
});

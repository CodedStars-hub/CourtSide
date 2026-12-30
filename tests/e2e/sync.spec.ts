import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { demoWork } from "@/fixtures/demo";
import type { WorkData } from "@/lib/types";
import { signIn } from "./session";

/** Reading, saving and sharing work between tabs. Looks at what is saved, not at the screens. */

const LOGIN = "octo-student";
const DOWN = { ok: false, error: "github-down" };

function work(title: string, fetchedAt = new Date().toISOString()): WorkData {
  const data = demoWork(fetchedAt);
  const me = { login: LOGIN, avatarUrl: null };
  return { ...data, me, items: data.items.map((item) => ({ ...item, title })) };
}

const lines = (...events: unknown[]) =>
  events.map((event) => `${JSON.stringify(event)}\n`).join("");
const result = (data: WorkData, mode = "full") => ({ type: "result", mode, data });

type Answer = { status?: number; json?: unknown; body?: string };

/** Answers every tab. Returns the addresses asked for and a way to change the answer. */
async function pretendServer(context: BrowserContext, first: Answer) {
  const asked: string[] = [];
  let answer = first;
  await context.route("**/api/work*", async (route) => {
    asked.push(new URL(route.request().url()).search);
    await route.fulfill(answer);
  });
  return { asked, answerWith: (next: Answer) => (answer = next) };
}

/** The titles saved in IndexedDB for one person, without repeats. null when nothing is saved. */
function savedTitles(page: Page, login = LOGIN): Promise<string[] | null> {
  return page.evaluate(
    (key) =>
      new Promise<string[] | null>((resolve, reject) => {
        const open = indexedDB.open("courtside");
        // Never create the database here: that would hide a mistake in the app.
        open.onupgradeneeded = () => open.transaction!.abort();
        open.onerror = () => resolve(null);
        open.onsuccess = () => {
          const read = open.result.transaction("work").objectStore("work").get(key);
          read.onerror = () => reject(read.error);
          read.onsuccess = () => {
            open.result.close();
            const items: { title: string }[] | undefined = read.result?.data.items;
            resolve(items ? [...new Set(items.map((item) => item.title))] : null);
          };
        };
      }),
    login,
  );
}

const main = (page: Page) => page.locator("main");

test.beforeEach(async ({ context, baseURL }) => {
  await signIn(context, baseURL!);
});

test("opens from saved work while the network fails", async ({ page, context }) => {
  const server = await pretendServer(context, { body: lines(result(work("Saved title"))) });
  await page.goto("/");
  await expect(main(page)).toContainText("Saved title");
  await expect.poll(() => savedTitles(page)).toEqual(["Saved title"]);
  expect(server.asked[0]).toBe("");

  await context.unroute("**/api/work*");
  await context.route("**/api/work*", (route) => route.abort());
  await page.reload();
  await expect(main(page)).toContainText("Saved title");
  expect(await savedTitles(page)).toEqual(["Saved title"]);
});

test("shows saved work before the answer arrives, without a hydration problem", async ({
  page,
  context,
}) => {
  await pretendServer(context, { body: lines(result(work("Saved title"))) });
  await page.goto("/");
  await expect.poll(() => savedTitles(page)).toEqual(["Saved title"]);

  await context.unroute("**/api/work*");
  await context.route("**/api/work*", () => {}); // Never answers.
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));
  await page.reload();
  await expect(main(page)).toContainText("Saved title");
  expect(problems.filter((text) => /hydrat|did not match/i.test(text))).toEqual([]);
});

test("a stopped or failed sync keeps the old copy, and the next one continues from it", async ({
  page,
  context,
}) => {
  const first = work("Old title", new Date(Date.now() - 60_000).toISOString());
  const server = await pretendServer(context, { body: lines(result(first)) });
  await page.goto("/");
  await expect.poll(() => savedTitles(page)).toEqual(["Old title"]);

  const next = lines({ type: "progress", open: 1, finished: 1 }, result(work("New title")));
  const failures: Answer[] = [
    { status: 502, json: DOWN },
    { body: next.slice(0, -500) }, // Cut off halfway.
    { body: lines({ type: "error", error: "github-down" }) },
  ];
  for (const failure of failures) {
    server.answerWith(failure);
    const before = server.asked.length;
    await page.reload();
    await expect.poll(() => server.asked.length).toBeGreaterThan(before);
    await expect(main(page)).toContainText("Old title");
    expect(await savedTitles(page)).toEqual(["Old title"]);
  }

  server.answerWith({ body: lines(result(work("New title"), "changes")) });
  await page.reload();
  await expect(main(page)).toContainText("New title");
  const since = `?since=${encodeURIComponent(first.fetchedAt)}`;
  expect(new Set(server.asked.slice(1))).toEqual(new Set([since]));
});

test("a second tab gets the update without asking again", async ({ page, context }) => {
  const old = work("Old title", new Date(Date.now() - 60_000).toISOString());
  const server = await pretendServer(context, { body: lines(result(old)) });
  await page.goto("/");
  await expect(main(page)).toContainText("Old title");

  server.answerWith({ body: lines(result(work("New title"), "changes")) });
  const second = await context.newPage();
  await second.goto("/");
  await expect(main(second)).toContainText("New title");
  await expect(main(page)).toContainText("New title");
  expect(server.asked).toHaveLength(2);
});

test("work of another account in this browser is deleted", async ({ page, context }) => {
  await pretendServer(context, { body: lines(result(work("My title"))) });
  await page.goto("/");
  await expect.poll(() => savedTitles(page)).toEqual(["My title"]);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open("courtside");
        open.onsuccess = () => {
          const change = open.result.transaction("work", "readwrite");
          change.objectStore("work").put({ data: { items: [{ title: "Theirs" }] } }, "sam");
          change.oncomplete = () => {
            open.result.close();
            resolve();
          };
        };
      }),
  );
  expect(await savedTitles(page, "sam")).toEqual(["Theirs"]);
  await page.reload();
  await expect.poll(() => savedTitles(page, "sam")).toBeNull();
  expect(await savedTitles(page)).toEqual(["My title"]);
});

test("damaged saved work is read again", async ({ page, context }) => {
  const server = await pretendServer(context, { body: lines(result(work("Good title"))) });
  await page.goto("/");
  await expect.poll(() => savedTitles(page)).toEqual(["Good title"]);
  await page.evaluate(
    (login) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open("courtside");
        open.onsuccess = () => {
          const change = open.result.transaction("work", "readwrite");
          change.objectStore("work").put({ version: 1, login, data: { items: [{}] } }, login);
          change.oncomplete = () => {
            open.result.close();
            resolve();
          };
        };
      }),
    LOGIN,
  );
  await page.reload();
  await expect(main(page)).toContainText("Good title");
  expect(server.asked.at(-1)).toBe("");
});

test("works without storage", async ({ page, context }) => {
  await context.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", { get: () => undefined });
  });
  await pretendServer(context, { body: lines(result(work("From GitHub"))) });
  await page.goto("/");
  await expect(main(page)).toContainText("From GitHub");
});

test("signing out removes the saved copy, also from other tabs", async ({ page, context }) => {
  await pretendServer(context, { body: lines(result(work("Private title"))) });
  await page.goto("/");
  const second = await context.newPage();
  await second.goto("/");
  await expect(main(second)).toContainText("Private title");

  await page.locator("summary").filter({ hasText: LOGIN }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("link", { name: "Sign in with GitHub" }).first()).toBeVisible();
  expect(await savedTitles(page)).toBeNull();
  await expect(main(second)).not.toContainText("Private title");
});

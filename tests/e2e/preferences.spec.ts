import { expect, test } from "@playwright/test";
import { signIn } from "./session";

const join = { name: /^Join / };
const leave = { name: /^Leave / };

test("choices survive a reload that happens straight away", async ({ page }) => {
  await page.goto("/demo/programs");
  await page.getByRole("button", leave).click();
  await page.reload();
  await expect(page.getByRole("button", join)).toBeVisible();
});

test("a choice in one tab shows up in another", async ({ context }) => {
  const [first, second] = [await context.newPage(), await context.newPage()];
  await first.goto("/demo/programs");
  await second.goto("/demo/programs");
  await expect(second.getByRole("button", leave)).toBeVisible();
  await first.getByRole("button", leave).click();
  await expect(second.getByRole("button", join)).toBeVisible();
});

test("the demo and a signed-in account do not share choices", async ({
  page,
  context,
  baseURL,
}) => {
  await page.goto("/demo/programs");
  await expect(page.getByRole("button", leave)).toBeVisible();
  await signIn(context, baseURL!);
  await page.route("**/api/work*", (route) =>
    route.fulfill({
      body: JSON.stringify({
        type: "result",
        mode: "full",
        data: {
          me: { login: "octo-student", avatarUrl: null },
          items: [],
          fetchedAt: new Date().toISOString(),
          warnings: [],
          followUpDays: {},
        },
      }),
    }),
  );
  await page.goto("/programs");
  await expect(page.getByRole("button", join)).toBeVisible();
});

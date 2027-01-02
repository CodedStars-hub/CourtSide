import { expect, test } from "@playwright/test";

test("sets and removes a follow-up time for one project", async ({ page }) => {
  await page.goto("/demo/settings");
  // Enabled once the page has started, so the choice below is not lost.
  await expect(page.getByRole("button", { name: "Save", exact: true })).toBeEnabled();
  await page.getByRole("combobox", { name: "Project" }).selectOption("example-labs/flashkv");
  await expect(page.getByText("Without your choice, we wait 5 days here.")).toBeVisible();

  const days = page.getByRole("spinbutton", { name: "Days to wait" });
  const save = page.getByRole("button", { name: "Save", exact: true });
  const times = page.getByRole("list", { name: "Your own times" });
  await days.fill("61");
  await save.click();
  await expect(times).toBeHidden();

  await days.fill("10");
  await save.click();
  await expect(times.getByText("example-labs/flashkv: 10 days")).toBeVisible();

  await page.getByRole("button", { name: "Remove your time for example-labs/flashkv" }).click();
  await expect(times).toBeHidden();
});

test("deletes demo data only after a confirm step", async ({ page }) => {
  await page.goto("/demo/settings");
  // Stands in for the choices of someone who also uses the real app in this browser.
  await page.evaluate(() => localStorage.setItem("courtside:preferences:v1:sam", "kept"));
  await expect(page.getByRole("button", { name: "Save", exact: true })).toBeEnabled();
  await page.getByRole("combobox", { name: "Project" }).selectOption("example-labs/flashkv");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const times = page.getByRole("list", { name: "Your own times" });
  await expect(times).toBeVisible();

  await page.getByRole("button", { name: "Delete my demo data" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete your demo data?" });
  await dialog.getByRole("button", { name: "Keep it" }).click();
  await expect(dialog).toBeHidden();
  await expect(times).toBeVisible();

  await page.getByRole("button", { name: "Delete my demo data" }).click();
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("Done. The demo is back to how it started.")).toBeVisible();
  await expect(times).toBeHidden();

  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys.filter((key) => key.startsWith("courtside:preferences"))).toEqual([
    "courtside:preferences:v1:sam",
  ]);
});

test("brings contributions back from waiting", async ({ page }) => {
  // In the demo, pressing the main button plays the whole trip to GitHub and back.
  await page.goto("/demo/contributions?tab=open");
  await page
    .getByRole("link", { name: /^Open comment/ })
    .first()
    .click();
  await expect(page.getByText(/^Done\. Now waiting for/)).toBeVisible();

  await page.goto("/demo/settings");
  const section = page.getByRole("region", { name: "Moved to waiting" });
  await expect(section.getByText("1 contribution moved to waiting")).toBeVisible();
  await section.getByRole("button", { name: "Move it back" }).click();
  await expect(section.getByText("You have not moved anything")).toBeVisible();
});

test("a project can count as personal", async ({ page }) => {
  await page.goto("/demo/settings");
  const kind = page.getByRole("combobox", { name: "flashkv counts as" });
  await expect(kind).toHaveValue("open-source");
  await kind.selectOption("personal");
  await page.goto("/demo/impact");
  await expect(
    page.getByRole("region", { name: "My projects" }).getByRole("link", { name: /flashkv/ }),
  ).toBeVisible();
});

test("the privacy page works signed out", async ({ page }) => {
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: "Privacy", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "your applications on GitHub" })).toHaveAttribute(
    "href",
    "https://github.com/settings/applications",
  );
  await page.getByRole("link", { name: "Courtside home" }).click();
  await expect(page).toHaveURL(/\/$/);
});

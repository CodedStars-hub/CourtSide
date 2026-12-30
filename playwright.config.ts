import { defineConfig, devices } from "@playwright/test";
import { testSessionSecret } from "./tests/e2e/session";

const port = Number(process.env.PORT ?? 3100);

// Browser tests use the demo data only, never live GitHub.
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: `http://localhost:${port}`, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"], viewport: { width: 360, height: 740 } } },
  ],
  webServer: {
    // The build gets no settings on purpose: it must not bake "signed out" into any page.
    command: `env -u GITHUB_CLIENT_ID npm run build && npm run start -- --port ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    // Made-up values, so the signed-in pages can be tested. No request reaches GitHub.
    env: {
      GITHUB_CLIENT_ID: "test-client",
      GITHUB_CLIENT_SECRET: "test-secret",
      SESSION_SECRET: testSessionSecret,
      APP_URL: `http://localhost:${port}`,
      DATABASE_URL: "",
    },
  },
});

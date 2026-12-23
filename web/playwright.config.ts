import { defineConfig, devices } from "@playwright/test";

const isCI = Boolean(process.env.CI);
const URL = "http://localhost:4173";

// Tests run against the production build, the same files that go to GitHub Pages.
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [["github"], ["list"]] : "list",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: URL,
    // Locally this uses the Edge that Windows already has, so there is no browser to download.
    channel: isCI ? undefined : "msedge",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run preview -- --port 4173 --strictPort",
    url: URL,
    reuseExistingServer: false,
  },
});

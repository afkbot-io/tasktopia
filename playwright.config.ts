import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:5173";
// Fixture safety checks in workers must see the same resolved target as the
// runner, including the default isolated server started by `test:e2e`.
process.env.E2E_BASE_URL = baseURL;
const seedCommand = process.env.E2E_SEED_COMMAND ?? "npm run seed:test";
const testDatabaseURL = process.env.TEST_DATABASE_URL
  ?? "postgres://tasktopia:tasktopia@127.0.0.1:55432/tasktopia_test";
// The server and direct database fixtures must use the same isolated database.
// webServer.env alone does not propagate this alias into Playwright workers.
process.env.E2E_DATABASE_URL ??= testDatabaseURL;
const serverPort = new URL(baseURL).port || (baseURL.startsWith("https:") ? "443" : "80");
const webCommand = process.env.E2E_WEB_COMMAND
  ?? `${seedCommand} && npm run build && NODE_ENV=production PORT=${serverPort} SESSION_COOKIE_SECURE=false npm start`;

const extended = process.env.E2E_EXTENDED === "true";
const pwaSpecs = /(?:mobile-pwa|pwa-update)\.spec\.ts/;
const compatibilitySpecs = /(?:auth-game-entry|city-documents|ui-design-review|news-feed-explicit)\.spec\.ts/;
const scaleSpecs = /(?:city-200-loading|city-quarter-character|map-opening-budget|release-scale|everyday-city-performance)\.spec\.ts/;
const desktopViewport = { width: 1440, height: 900 };
const desktopCompatibility = {
  testMatch: compatibilitySpecs,
  grep: extended ? undefined : /@compat/,
};
const mobileCompatibility = {
  testMatch: [compatibilitySpecs, /(?:living-city-events|transport-rework-live|sprint-continuation)\.spec\.ts/],
  grep: /@compat|@mobile/,
};

export default defineConfig({
  testDir: "./tests/e2e",
  grepInvert: extended ? undefined : /@extended/,
  timeout: 60_000,
  // Hosted software renderers need longer for first-scene readiness. Explicit
  // performance budgets and fault-injection timeouts remain in their tests.
  expect: { timeout: process.env.CI ? 15_000 : 5_000 },
  // Stateful UI scenarios intentionally share one seeded country. Running
  // them concurrently makes tests rename/delete data underneath each other.
  workers: 1,
  webServer: {
    command: webCommand,
    url: baseURL,
    // `localhost` and `127.0.0.1` are distinct origins. Tie the API's CSRF
    // allow-list to the exact origin Playwright opens in every environment.
    env: {
      APP_ORIGIN: baseURL,
      AUTH_RATE_LIMIT_MAX: "100",
      // One local IP drives many independent users and reload journeys in CI.
      CITY_SCENE_RATE_LIMIT_MAX: "300",
      REGISTRATION_ENABLED: "true",
      DATABASE_URL: process.env.E2E_DATABASE_URL ?? testDatabaseURL,
      TEST_DATABASE_URL: testDatabaseURL,
      VAPID_SUBJECT: "mailto:e2e@tasktopia.local",
      VAPID_PUBLIC_KEY: "BJr0tc_HuCMQJu3JNPXyXdHtYn6BfvSw7C-gDbRQKwtFDGRg8dTM8kUJQTiG49l7O1AvdtGHst44gv-wfpFegZM",
      VAPID_PRIVATE_KEY: "gI87ZWE09zw6Mc76CD9oKQCpRsJGFjdgOWgLjmKDKUA",
    },
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      testIgnore: [pwaSpecs, /device-compatibility\.spec\.ts/, ...(extended ? [] : [scaleSpecs])],
      use: {
        ...devices["Desktop Chrome"],
        viewport: desktopViewport,
        // Intercepting lazy chunks must bypass the dedicated PWA cache.
        serviceWorkers: "block",
      },
    },
    { name: "ui-review-firefox", ...desktopCompatibility, use: { ...devices["Desktop Firefox"], viewport: desktopViewport, serviceWorkers: "block" } },
    { name: "ui-review-webkit", ...desktopCompatibility, use: { ...devices["Desktop Safari"], viewport: desktopViewport, serviceWorkers: "block" } },
    { name: "ui-review-mobile-chromium", ...mobileCompatibility, use: { ...devices["Pixel 7"], serviceWorkers: "block" } },
    { name: "ui-review-mobile-webkit", ...mobileCompatibility, use: { ...devices["iPhone 13"], serviceWorkers: "block" } },
    { name: "mobile-chromium", testMatch: pwaSpecs, use: { ...devices["Pixel 7"] } },
    { name: "mobile-webkit", testMatch: pwaSpecs, use: { ...devices["iPhone 13"] } },
    ...(extended ? [{
      name: "webkit-visual",
      grepInvert: /@extended/,
      testMatch: /(?:transport-rework-live|city-transport-furniture|city-200-loading|city-development|world-digest|task-entry|atlas-transport|atlas-flight-geometry|atlas-pixel-zoom|planet-feedback|visual-consistency|visual-services|world-preferences|city-asset-overlap|forest-ui-design|forest-ui-surfaces|forest-ui-archive|forest-ui-states|living-city-events|everyday-city-events)\.spec\.ts/,
      use: { ...devices["Desktop Safari"], viewport: desktopViewport, serviceWorkers: "block" as const },
    }] : []),
  ],
});

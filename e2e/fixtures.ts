import { test as base, expect } from '@playwright/test';

/**
 * Collects anything that would indicate a broken page: uncaught exceptions,
 * console errors and failed same-origin requests. Every test using this fixture
 * fails if any were recorded, so individual tests don't have to check.
 */
export const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page, baseURL }, use) => {
      const problems: string[] = [];

      page.on('pageerror', (err) => problems.push(`page error: ${err.message}`));
      page.on('console', (msg) => {
        // HTTP failures are tracked via responses below (which knows to skip pages that are
        // meant to 404), so ignore the browser's generic "Failed to load resource" message.
        if (msg.type() === 'error' && !msg.text().startsWith('Failed to load resource')) {
          problems.push(`console error: ${msg.text()}`);
        }
      });
      page.on('response', (res) => {
        if (res.url().startsWith(baseURL!) && res.status() >= 400 && !res.request().isNavigationRequest()) {
          problems.push(`HTTP ${res.status()}: ${res.url()}`);
        }
      });
      page.on('requestfailed', (req) => {
        if (req.url().startsWith(baseURL!)) problems.push(`request failed: ${req.url()}`);
      });

      await use(problems);

      expect(problems, 'page should load without errors').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

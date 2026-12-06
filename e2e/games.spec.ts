import { test, expect } from './fixtures';

const games = [
  { path: '/projects/asteroids', wasm: '/static/asteroids-wasm.wasm', button: 'Thrust', key: 'KeyW' },
  { path: '/projects/cellular_automaton', wasm: '/static/cellular-automaton.wasm', button: 'Pause', key: 'Space' },
  { path: '/projects/life', wasm: '/static/life.wasm' },
];

for (const { path, wasm, button, key } of games) {
  test.describe(path, () => {
    test('downloads and starts the wasm game', async ({ page }) => {
      const wasmResponse = page.waitForResponse((res) => res.url().endsWith(wasm));
      await page.goto(path);

      const res = await wasmResponse;
      expect(res.status()).toBe(200);
      expect(res.headers()['content-type']).toBe('application/wasm');

      const canvas = page.locator('canvas#glcanvas');
      await expect(canvas).toBeVisible();

      // The miniquad loader sets the `wasm_exports` global once the module is instantiated.
      await expect
        .poll(() => page.evaluate(() => typeof (window as any).wasm_exports?.frame))
        .toBe('function');

      // Give the game loop a moment to surface any runtime errors (checked by the fixture).
      await page.waitForTimeout(1000);
    });

    if (button && key) {
      test(`"${button}" button sends ${key} to the game`, async ({ page }) => {
        await page.goto(path);

        await page.locator('canvas#glcanvas').evaluate((c) => {
          (window as any).__keys = [];
          c.addEventListener('keydown', (e) => (window as any).__keys.push(`down:${(e as KeyboardEvent).code}`));
          c.addEventListener('keyup', (e) => (window as any).__keys.push(`up:${(e as KeyboardEvent).code}`));
        });

        const control = page.getByRole('button', { name: button });
        await control.hover();
        await page.mouse.down();
        await page.mouse.up();

        await expect.poll(() => page.evaluate(() => (window as any).__keys)).toEqual([`down:${key}`, `up:${key}`]);
      });
    }
  });
}

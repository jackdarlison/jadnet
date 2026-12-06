import { test, expect } from './fixtures';

const pages = [
  { path: '/', title: 'Home', heading: 'Jack Darlison.' },
  { path: '/projects', title: 'Projects', heading: 'Projects.' },
  { path: '/projects/asteroids', title: 'Asteroids', heading: 'Asteroids.' },
  { path: '/projects/cellular_automaton', title: 'Cellular Automaton', heading: 'Cellular Automaton.' },
  { path: '/projects/life', title: 'Life', heading: 'Game of Life.' },
];

for (const { path, title, heading } of pages) {
  test(`${path} renders`, async ({ page }) => {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle(title);
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
  });
}

test('stylesheet is applied', async ({ page }) => {
  await page.goto('/');
  const rules = await page.evaluate(() => {
    const sheet = [...document.styleSheets].find((s) => s.href?.endsWith('/static/main.css'));
    return sheet?.cssRules.length ?? 0;
  });
  expect(rules).toBeGreaterThan(0);
});

test('navigation moves between pages', async ({ page }) => {
  await page.goto('/');

  await page.locator('a[href="/projects"]').first().click();
  await expect(page).toHaveURL('/projects');
  await expect(page.getByRole('heading', { level: 1, name: 'Projects.' })).toBeVisible();

  await page.locator('a[href="/"]').first().click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Jack Darlison.' })).toBeVisible();
});

test('there is no blog', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('a[href^="/blog"]')).toHaveCount(0);
  await expect(page.getByText(/blog/i)).toHaveCount(0);
});

test('every project is listed and reachable', async ({ page }) => {
  await page.goto('/projects');
  const projects = [
    { name: 'Asteroids', href: '/projects/asteroids' },
    { name: 'Temporal Engineer', href: 'https://joshpattman.itch.io/temporal-engineer' },
    { name: 'Cellular Automaton', href: '/projects/cellular_automaton' },
  ];
  const width = page.viewportSize()!.width;
  for (const { name, href } of projects) {
    const heading = page.getByRole('heading', { name });
    await expect(heading).toBeVisible();
    // Laid out within the page width, not tucked off to the side (e.g. in a carousel).
    const box = (await heading.boundingBox())!;
    expect(box.x + box.width, `${name} fits horizontally`).toBeLessThanOrEqual(width);
    await expect(page.locator(`a[href="${href}"]`)).toBeVisible();
  }
});

test('project cards open their game', async ({ page }) => {
  await page.goto('/projects');
  await page.locator('a[href="/projects/cellular_automaton"]').click();
  await expect(page).toHaveURL('/projects/cellular_automaton');
});

test('projects has no placeholder cards', async ({ page }) => {
  await page.goto('/projects');
  await expect(page.getByText(/come back later|coming soon/i)).toHaveCount(0);
});

test('in-page links point at something that exists', async ({ page }) => {
  for (const path of ['/', '/projects']) {
    await page.goto(path);
    const broken = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')]
        .map((a) => a.getAttribute('href')!)
        .filter((href) => href.length > 1 && !document.getElementById(href.slice(1))),
    );
    expect(broken, `${path} has links to missing anchors`).toEqual([]);
  }
});

test('unknown pages show the 404 page', async ({ page }) => {
  const res = await page.goto('/this/does/not/exist');
  expect(res?.status()).toBe(404);
  await expect(page.getByText('There is nothing here')).toBeVisible();
  // Still the full site shell, so visitors can navigate away.
  await expect(page.locator('a[href="/projects"]').first()).toBeVisible();
});

test('social links point to the right profiles', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('a[href="https://github.com/jackdarlison"]')).toBeVisible();
  await expect(page.locator('a[href="https://www.linkedin.com/in/jackdarlison/"]')).toBeVisible();
});

test('chosen theme persists across reloads', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Theme' }).click();
  await page.getByRole('radio', { name: 'Abyss' }).check();

  await page.reload();
  expect(await page.evaluate(() => localStorage.getItem('theme-dropdown'))).toBe('abyss');
  // The menu is closed after reload, so the radio is hidden but should still be selected.
  await expect(page.getByRole('radio', { name: 'Abyss', includeHidden: true })).toBeChecked();
});

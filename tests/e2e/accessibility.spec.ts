import { expect, expectAccessible, test } from './support/app';

const kSections = ['home', 'callouts', 'output', 'hotkeys', 'general', 'changelog', 'help', 'support'];

for (const width of [720, 1100]) {
  test.describe(`at ${width} px`, () => {
    test.use({ viewport: { width, height: width === 720 ? 560 : 700 } });

    for (const section of kSections) {
      test(`${section} meets WCAG 2.2 AA`, async ({ app }) => {
        await app.section(section);
        await expectAccessible(app.desktop);
      });
    }
  });
}

test.describe('favorite champions', () => {
  test.use({ appOptions: { settings: { champSelectHover: true, pickFavorites: [1, 2, 3], banFavorites: [4] } } });

  test('meets WCAG 2.2 AA with reorderable favorites', async ({ app }) => {
    await expect(app.desktop.locator('[data-favorite-list="pickFavorites"] li')).toHaveCount(3);
    await expectAccessible(app.desktop);
  });
});

test.describe('Live Timers', () => {
  test.use({ appOptions: { gameRunning: true } });

  test('meets WCAG 2.2 AA while syncing and once synced', async ({ app }) => {
    await app.clock(600);
    await expect(app.desktop.locator('#syncNote')).toBeVisible();
    await expectAccessible(app.desktop);
    await app.players();
    await app.play(601, 605);
    await expect(app.desktop.locator('#syncNote')).toBeHidden();
    await app.desktop.locator('#eachToggle').click();
    await expectAccessible(app.desktop);
  });

  test('meets WCAG 2.2 AA in the compact layout with the drawer open', async ({ app }) => {
    await app.desktop.setViewportSize({ width: 600, height: 560 });
    await app.players();
    await app.clock(60);
    await app.desktop.locator('#drawerToggle').click();
    await expect(app.desktop.locator('#drawerToggle')).toHaveAttribute('aria-expanded', 'true');
    await expectAccessible(app.desktop);
  });
});

test.describe('in-game overlay', () => {
  test.use({ appOptions: { gameRunning: true, settings: { acknowledgeMode: true } } });

  test('meets WCAG 2.2 AA with notices and reminders on screen', async ({ app }) => {
    await app.players();
    await app.play(1, 300, { 300: () => app.camp(0, 'Dragon', true) });
    await expect(app.notices!.locator('#pending .notice-pending')).toHaveCount(1);
    await expectAccessible(app.notices!);
  });

  test('moves the box with the arrow keys', async ({ app }) => {
    const notices = app.notices!;
    const handle = notices.locator('#moveHandle');
    const lastBounds = () => notices.evaluate(() => {
      const bounds = (window as unknown as { __e2e: { log: { bounds: { x: number; y: number }[] } } }).__e2e.log.bounds;
      return bounds[bounds.length - 1] ?? null;
    });
    await expect.poll(lastBounds).not.toBeNull();
    const before = await lastBounds();
    await handle.focus();
    await notices.keyboard.press('ArrowRight');
    await expect.poll(async () => (await lastBounds())?.x).toBe((before?.x ?? 0) + 8);
    await notices.keyboard.press('Shift+ArrowDown');
    await expect.poll(async () => (await lastBounds())?.y).toBe((before?.y ?? 0) + 32);
  });
});

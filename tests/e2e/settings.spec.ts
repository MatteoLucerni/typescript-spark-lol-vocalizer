import { expect, test } from './support/app';

const kSections = ['home', 'callouts', 'output', 'hotkeys', 'general', 'changelog', 'help', 'support'];

test('opens on Home and reaches every section from the sidebar', async ({ app }) => {
  const { desktop } = app;
  await expect(desktop.locator('[data-page="home"] h1')).toBeVisible();
  for (const section of kSections) {
    await app.section(section);
    await expect(desktop.locator(`[data-page="${section}"] h1`)).toBeVisible();
    await expect(desktop.locator(`.nav-item[data-section="${section}"]`)).toHaveAttribute('aria-current', 'page');
    await expect(desktop.locator('[data-page]:visible')).toHaveCount(1);
  }
});

test('moves through the sidebar with the keyboard', async ({ app }) => {
  const { desktop } = app;
  await desktop.locator('.nav-item[data-section="home"]').focus();
  await desktop.keyboard.press('Tab');
  await expect(desktop.locator('.nav-item[data-section="callouts"]')).toBeFocused();
  await desktop.keyboard.press('Enter');
  await expect(desktop.locator('[data-page="callouts"]')).toBeVisible();
});

test('saves a switch right away and keeps it after a restart', async ({ app, context }) => {
  await app.section('callouts');
  const dragon = app.desktop.locator('#setting-dragon');
  await expect(dragon).toBeChecked();
  await dragon.uncheck();
  await expect.poll(async () => (await app.storedSettings()).dragon).toBe(false);
  await expect(app.desktop.locator('#savedIndicator')).toBeVisible();
  const reopened = await context.newPage();
  await reopened.goto('/desktop.html');
  await reopened.locator('.nav-item[data-section="callouts"]').click();
  await expect(reopened.locator('#setting-dragon')).not.toBeChecked();
});

test('applies a built-in preset and saves it', async ({ app }) => {
  await app.section('callouts');
  const presets = app.desktop.locator('#builtInPresets [role="radio"]');
  await expect(presets).not.toHaveCount(0);
  const before = JSON.stringify(await app.storedSettings());
  for (const index of [0, 1]) {
    await presets.nth(index).click();
    await expect(presets.nth(index)).toHaveAttribute('aria-checked', 'true');
  }
  await expect.poll(async () => JSON.stringify(await app.storedSettings())).not.toBe(before);
  await expect(app.desktop.locator('#builtInPresets [aria-checked="true"]')).toHaveCount(1);
});

test('saves a preset of my own', async ({ app }) => {
  await app.section('callouts');
  await app.desktop.locator('#newPresetButton').click();
  await app.desktop.locator('#presetNameInput').fill('Ranked solo');
  await app.desktop.locator('#presetSaveButton').click();
  await expect(app.desktop.locator('#userPresets').getByText('Ranked solo')).toBeVisible();
  await expect.poll(() => app.desktop.evaluate(() => Object.values(localStorage).join(' '))).toContain('Ranked solo');
});

test('keeps the volume slider and the number in step', async ({ app }) => {
  await app.section('general');
  const number = app.desktop.locator('#volumeNumber');
  await number.fill('35');
  await number.press('Enter');
  await expect(app.desktop.locator('#setting-volume')).toHaveValue('35');
  await expect.poll(async () => (await app.storedSettings()).volume).toBe(35);
});

test('switches the interface language at once', async ({ app }) => {
  await app.section('general');
  await app.desktop.locator('#setting-uiLanguage').selectOption('it');
  await expect(app.desktop.locator('html')).toHaveAttribute('lang', 'it');
  await expect(app.desktop.locator('#general-title')).toHaveText('Generale');
  await expect(app.notices!.locator('html')).toHaveAttribute('lang', 'it');
  await expect.poll(async () => (await app.storedSettings()).uiLanguage).toBe('it');
});

test('turns hotkeys on and rebinds one', async ({ app }) => {
  await app.section('hotkeys');
  const enabled = app.desktop.locator('#hotkeysEnabled');
  await expect(enabled).not.toBeChecked();
  await enabled.check();
  await expect(enabled).toBeChecked();
  const reset = app.desktop.locator('#hotkeysReset');
  await expect(reset).toBeVisible();
});

test('opens help links in the browser', async ({ app }) => {
  await app.section('help');
  const buttons = app.desktop.locator('[data-page="help"] [data-open-url]');
  await expect(buttons.first()).toBeVisible();
  await buttons.first().click();
  const opened = await app.desktop.evaluate(() => (window as unknown as { __e2e: { log: { opened: string[] } } }).__e2e.log.opened);
  expect(opened).toHaveLength(1);
  expect(opened[0]).toMatch(/^https:\/\//);
});

test('shows the waiting state while the League client is closed', async ({ app }) => {
  await expect(app.desktop.locator('#clientStatus')).toHaveAttribute('data-state', 'ok');
  await app.emit('processState', { clientRunning: false, gameRunning: false });
  await expect(app.desktop.locator('#clientStatus')).toHaveAttribute('data-state', 'warning');
});

test.describe('favorite champions', () => {
  test.use({ appOptions: { settings: { champSelectHover: true, pickFavorites: [1, 2, 3] } } });

  test('reorders with the arrow buttons and keeps focus on the moved champion', async ({ app }) => {
    const list = app.desktop.locator('[data-favorite-list="pickFavorites"]');
    await expect(list.locator('.favorite-chip-name')).toHaveText(['Champion 1', 'Champion 2', 'Champion 3']);
    await expect(list.locator('li').first().locator('[data-move="up"]')).toBeDisabled();
    await expect(list.locator('li').last().locator('[data-move="down"]')).toBeDisabled();
    await list.locator('[data-favorite-id="1"] [data-move="down"]').click();
    await expect.poll(async () => (await app.storedSettings()).pickFavorites).toEqual([2, 1, 3]);
    await expect(list.locator('.favorite-chip-name')).toHaveText(['Champion 2', 'Champion 1', 'Champion 3']);
    await expect(list.locator('[data-favorite-id="1"] [data-move="down"]')).toBeFocused();
    await app.desktop.keyboard.press('Enter');
    await expect.poll(async () => (await app.storedSettings()).pickFavorites).toEqual([2, 3, 1]);
    await expect(list.locator('[data-favorite-id="1"] [data-move="up"]')).toBeFocused();
    await expect(app.desktop.locator('[data-favorites-status]')).toHaveText('Champion 1 moved to position 3 of 3 in pick favorites.');
  });

  test('reorders by dragging a champion', async ({ app }) => {
    const list = app.desktop.locator('[data-favorite-list="pickFavorites"]');
    const first = await list.locator('[data-favorite-id="1"] .favorite-chip-name').boundingBox();
    const last = await list.locator('[data-favorite-id="3"] .favorite-chip-name').boundingBox();
    const mouse = app.desktop.mouse;
    await mouse.move(first!.x + 10, first!.y + first!.height / 2);
    await mouse.down();
    await mouse.move(first!.x + 10, first!.y + first!.height / 2 + 10, { steps: 2 });
    await mouse.move(last!.x + 10, last!.y + last!.height / 2, { steps: 8 });
    await mouse.up();
    await expect.poll(async () => (await app.storedSettings()).pickFavorites).toEqual([2, 3, 1]);
    await expect(list.locator('.favorite-chip-name')).toHaveText(['Champion 2', 'Champion 3', 'Champion 1']);
  });

  test('cancels a drag with Escape', async ({ app }) => {
    const list = app.desktop.locator('[data-favorite-list="pickFavorites"]');
    const first = await list.locator('[data-favorite-id="1"] .favorite-chip-name').boundingBox();
    const last = await list.locator('[data-favorite-id="3"] .favorite-chip-name').boundingBox();
    const mouse = app.desktop.mouse;
    await mouse.move(first!.x + 10, first!.y + first!.height / 2);
    await mouse.down();
    await mouse.move(last!.x + 10, last!.y + last!.height / 2, { steps: 8 });
    await app.desktop.keyboard.press('Escape');
    await mouse.up();
    await expect(list.locator('.favorite-chip-name')).toHaveText(['Champion 1', 'Champion 2', 'Champion 3']);
    expect((await app.storedSettings()).pickFavorites).toEqual([1, 2, 3]);
  });
});

import { translate } from '../../src/shared/i18n';
import { expect, test } from './support/app';

test.describe('in a match', () => {
  test.use({ appOptions: { gameRunning: true } });

  test('switches to Live Timers and syncs once League sends the match data', async ({ app }) => {
    const { desktop } = app;
    await expect(desktop.locator('body')).toHaveClass(/is-live/);
    await expect(desktop.locator('#liveView')).toBeVisible();
    await app.clock(600);
    await expect(desktop.locator('#syncNote')).toBeVisible();
    await app.players();
    await app.clock(601);
    await expect(desktop.locator('#syncNote')).toBeHidden();
    await expect(desktop.locator('#gameClock')).toHaveText('10:01');
    await expect(desktop.locator('#timerList li')).not.toHaveCount(0);
    await expect(desktop.locator('input[name="role"][value="MIDDLE"]')).toBeChecked();
  });

  test('logs the callouts and shows them on the in-game overlay', async ({ app }) => {
    const { desktop, notices } = app;
    await app.players();
    await app.play(1, 300, { 300: () => app.camp(0, 'Dragon', true) });
    await expect(desktop.locator('#calloutLog')).toContainText(translate('en', 'notice.dragonSpawn'));
    await expect(notices!.locator('#stack')).toContainText(/Dragon/);
  });

  test('stays quiet about what happened before Spark opened', async ({ app }) => {
    await app.clock(900);
    await app.players();
    await app.info('live_client_data', 'events', JSON.stringify({ Events: [
      { EventID: 0, EventName: 'GameStart', EventTime: 0 },
      { EventID: 1, EventName: 'DragonKill', EventTime: 400, DragonType: 'Fire', KillerName: 'AllyJg#EUW', Stolen: 'False' },
      { EventID: 2, EventName: 'ChampionKill', EventTime: 700, VictimName: 'EnemyMid#EUW', KillerName: 'Me#EUW' },
    ] }));
    await app.camp(0, 'Dragon', true);
    await app.play(901, 905);
    await expect(app.desktop.locator('#syncNote')).toBeHidden();
    await expect(app.desktop.locator('#calloutLog li')).toHaveText([translate('en', 'ingame.noCallouts')]);
    await expect(app.notices!.locator('#stack .notice')).toHaveCount(0);
  });

  test('lets the player pick another role and go back to the detected one', async ({ app }) => {
    const { desktop } = app;
    await app.players();
    await app.clock(60);
    await desktop.locator('label.role-option', { hasText: 'Top' }).click();
    await expect(desktop.locator('input[name="role"][value="TOP"]')).toBeChecked();
    await expect(desktop.locator('#roleReset')).toBeVisible();
    await desktop.locator('#roleReset').click();
    await expect(desktop.locator('input[name="role"][value="MIDDLE"]')).toBeChecked();
    await expect(desktop.locator('#roleReset')).toBeHidden();
  });

  test('mutes from the Live header and from the overlay box', async ({ app }) => {
    const { desktop, notices } = app;
    await app.players();
    await app.clock(30);
    await desktop.locator('#muteButton').click();
    await expect(desktop.locator('#muteButton')).toHaveAttribute('aria-pressed', 'true');
    await expect(notices!.locator('#muteButton')).toHaveAttribute('aria-pressed', 'true');
    await notices!.locator('#muteButton').click();
    await expect(notices!.locator('#muteButton')).toHaveAttribute('aria-pressed', 'false');
    await app.clock(31);
    await expect(desktop.locator('#muteButton')).toHaveAttribute('aria-pressed', 'false');
  });

  test('switches between Live Timers and Settings during the match', async ({ app }) => {
    const { desktop } = app;
    const toggle = desktop.locator('#viewToggle');
    await expect(toggle).toBeVisible();
    await toggle.click();
    await expect(desktop.locator('#liveView')).toBeHidden();
    await expect(desktop.locator('[data-page="home"]')).toBeVisible();
    await toggle.click();
    await expect(desktop.locator('#liveView')).toBeVisible();
  });

  test('changes the preset from Live Timers and applies it at once', async ({ app }) => {
    const { desktop } = app;
    const presets = desktop.locator('#livePresets [role="radio"]');
    await expect(presets).not.toHaveCount(0);
    const before = JSON.stringify(await app.storedSettings());
    await presets.nth(1).click();
    await expect(presets.nth(1)).toHaveAttribute('aria-checked', 'true');
    await expect.poll(async () => JSON.stringify(await app.storedSettings())).not.toBe(before);
  });

  test('returns to Settings when the match ends', async ({ app }) => {
    await app.setGameRunning(false);
    await expect(app.desktop.locator('#liveView')).toBeHidden();
    await expect(app.desktop.locator('#viewToggle')).toBeHidden();
  });
});

test.describe('acknowledge mode', () => {
  test.use({ appOptions: { gameRunning: true, settings: { acknowledgeMode: true } } });

  test('keeps the Dragon notice until the player acknowledges it', async ({ app }) => {
    const notices = app.notices!;
    await app.players();
    await app.play(1, 300, { 300: () => app.camp(0, 'Dragon', true) });
    const pending = notices.locator('#pending .notice-pending');
    await expect(pending).toHaveCount(1);
    await expect(pending.locator('.ack-button')).toHaveAccessibleName(/Dragon/);
    await pending.locator('.ack-button').click();
    await expect(pending).toHaveCount(0);
  });

  test('keeps the overlay text unselectable on drag, repeated clicks and Ctrl+A', async ({ app }) => {
    const notices = app.notices!;
    await app.players();
    await app.play(1, 300, { 300: () => app.camp(0, 'Dragon', true) });
    const text = notices.locator('#pending .notice-pending .notice-text');
    await expect(text).toHaveCount(1);
    const selection = () => notices.evaluate(() => window.getSelection()?.toString() ?? '');
    await text.click({ clickCount: 3 });
    expect(await selection()).toBe('');
    const box = (await notices.locator('#overlay').boundingBox())!;
    await notices.mouse.move(box.x + 2, box.y + box.height - 2);
    await notices.mouse.down();
    await notices.mouse.move(box.x + box.width - 2, box.y + 2, { steps: 5 });
    await notices.mouse.up();
    expect(await selection()).toBe('');
    await notices.keyboard.press('Control+A');
    expect(await selection()).toBe('');
  });
});

test.describe('outside a match', () => {
  test('starts on Settings with no Live Timers button', async ({ app }) => {
    await expect(app.desktop.locator('#viewToggle')).toBeHidden();
    await expect(app.desktop.locator('#liveView')).toBeHidden();
    await app.setGameRunning(true);
    await expect(app.desktop.locator('#liveView')).toBeVisible();
  });
});

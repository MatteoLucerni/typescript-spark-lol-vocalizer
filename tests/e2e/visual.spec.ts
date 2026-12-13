import type { SparkApp } from './support/app';
import { expect, test } from './support/app';

const kSettingsShots = [
  { section: 'home', width: 1100, height: 700, language: 'en' },
  { section: 'callouts', width: 1100, height: 700, language: 'en' },
  { section: 'callouts', width: 720, height: 560, language: 'de' },
  { section: 'output', width: 1100, height: 700, language: 'it' },
  { section: 'general', width: 720, height: 560, language: 'en' },
] as const;

async function settle(app: SparkApp): Promise<void> {
  await app.desktop.evaluate(() => document.fonts.ready);
}

for (const shot of kSettingsShots) {
  test.describe(`${shot.section} ${shot.language} ${shot.width}`, () => {
    test.use({ viewport: { width: shot.width, height: shot.height }, appOptions: { settings: { uiLanguage: shot.language } } });

    test('looks as approved', async ({ app }) => {
      await app.section(shot.section);
      await settle(app);
      await expect(app.desktop).toHaveScreenshot(`settings-${shot.section}-${shot.language}-${shot.width}.png`);
    });
  });
}

for (const shot of [{ width: 1100, height: 700, language: 'en' }, { width: 720, height: 560, language: 'it' }] as const) {
  test.describe(`live ${shot.language} ${shot.width}`, () => {
    test.use({ viewport: { width: shot.width, height: shot.height }, appOptions: { gameRunning: true, settings: { uiLanguage: shot.language } } });

    test('looks as approved', async ({ app }) => {
      await app.players();
      await app.play(1, 302, { 300: () => app.camp(0, 'Dragon', true) });
      await expect(app.desktop.locator('#gameClock')).toHaveText('5:02');
      await settle(app);
      await expect(app.desktop).toHaveScreenshot(`live-${shot.language}-${shot.width}.png`);
    });
  });
}

test.describe('overlay', () => {
  test.use({ appOptions: { gameRunning: true, settings: { acknowledgeMode: true, cannonWave: false, gankWarning: false } } });

  test('looks as approved with a reminder', async ({ app }) => {
    const notices = app.notices!;
    await app.players();
    await app.play(1, 300, { 300: () => app.camp(0, 'Dragon', true) });
    await expect(notices.locator('#pending .notice-pending')).toHaveCount(1);
    await expect(notices.locator('#stack > *')).toHaveCount(0, { timeout: 10_000 });
    await notices.evaluate(() => document.fonts.ready);
    await expect(notices.locator('#overlay')).toHaveScreenshot('overlay-reminder-en.png');
  });
});

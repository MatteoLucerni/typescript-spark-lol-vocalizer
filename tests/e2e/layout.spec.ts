import { kLanguages } from '../../src/shared/i18n/languages';
import { expect, expectNoHorizontalOverflow, test } from './support/app';

const kSections = ['home', 'callouts', 'output', 'hotkeys', 'general', 'changelog', 'help', 'support'];
const kSizes = [
  { width: 720, height: 560 },
  { width: 1100, height: 700 },
  { width: 1280, height: 720 },
];

for (const language of kLanguages) {
  test.describe(`${language}`, () => {
    test.use({ appOptions: { settings: { uiLanguage: language } } });

    test('fits every settings page at every window size without sideways scrolling', async ({ app }) => {
      for (const size of kSizes) {
        await app.desktop.setViewportSize(size);
        for (const section of kSections) {
          await app.section(section);
          await expectNoHorizontalOverflow(app.desktop);
        }
      }
    });
  });

  test.describe(`${language} in a match`, () => {
    test.use({ appOptions: { gameRunning: true, settings: { uiLanguage: language } } });

    test('fits Live Timers at every window size', async ({ app }) => {
      await app.players();
      await app.play(1, 300, { 300: () => app.camp(0, 'Dragon', true) });
      for (const size of kSizes) {
        await app.desktop.setViewportSize(size);
        await expect(app.desktop.locator('#liveView')).toBeVisible();
        await expectNoHorizontalOverflow(app.desktop);
      }
    });

    test('translates every visible text', async ({ app }) => {
      const untranslated = await app.desktop.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-i18n]')]
        .filter(element => element.textContent?.trim() === '')
        .map(element => element.dataset.i18n));
      expect(untranslated).toEqual([]);
    });
  });
}

import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type BrowserContext, type Page } from '@playwright/test';
import { kDefaultSettings, type SparkSettings } from '../../../src/shared/settings';
import { installFakeBridge, type HarnessConfig } from './fakeBridge';

export const kTestVersion = '1.5.1';

export interface LaunchOptions {
  gameRunning?: boolean;
  clientRunning?: boolean;
  settings?: Partial<SparkSettings>;
  notices?: boolean;
}

export const kLobby = JSON.stringify([
  { riotId: 'Me#EUW', riotIdGameName: 'Me', summonerName: 'Me#EUW', team: 'ORDER', position: 'MIDDLE', championName: 'Ahri' },
  { riotId: 'AllyJg#EUW', riotIdGameName: 'AllyJg', summonerName: 'AllyJg#EUW', team: 'ORDER', position: 'JUNGLE', championName: 'Vi' },
  { riotId: 'EnemyMid#EUW', riotIdGameName: 'EnemyMid', summonerName: 'EnemyMid#EUW', team: 'CHAOS', position: 'MIDDLE', championName: 'Zed' },
  { riotId: 'EnemyJg#EUW', riotIdGameName: 'EnemyJg', summonerName: 'EnemyJg#EUW', team: 'CHAOS', position: 'JUNGLE', championName: 'Lee Sin' },
]);

export function campPayload(name: string, alive: boolean): string {
  return JSON.stringify({ name, alive, vision: true, icon_status: '0' });
}

export class SparkApp {
  constructor(
    public readonly context: BrowserContext,
    public readonly background: Page,
    public readonly desktop: Page,
    public readonly notices: Page | null,
  ) {}

  public async emit(name: string, payload: unknown): Promise<void> {
    await this.background.evaluate(([event, value]) => (window as unknown as { __e2e: { emit(n: string, p: unknown): void } }).__e2e.emit(event as string, value), [name, payload] as const);
  }

  public async clock(seconds: number): Promise<void> {
    await this.emit('gameEvent', { key: 'match_clock', value: String(seconds) });
  }

  public async info(category: string, key: string, value: unknown): Promise<void> {
    await this.emit('gameInfo', { category, key, value });
  }

  public async players(): Promise<void> {
    await this.info('live_client_data', 'active_player', JSON.stringify({ riotId: 'Me#EUW', level: 6 }));
    await this.info('live_client_data', 'all_players', kLobby);
  }

  public async camp(index: number, name: string, alive: boolean): Promise<void> {
    await this.info('jungle_camps', `jungle_camp_${index}`, campPayload(name, alive));
  }

  public async play(from: number, to: number, steps: Record<number, () => Promise<void>> = {}): Promise<void> {
    for (let clock = from; clock <= to; clock++) {
      await steps[clock]?.();
      await this.clock(clock);
    }
  }

  public async setGameRunning(gameRunning: boolean): Promise<void> {
    await this.emit('processState', { clientRunning: true, gameRunning });
  }

  public async storedSettings(): Promise<SparkSettings> {
    return JSON.parse(await this.background.evaluate(() => localStorage.getItem('e2e.settings') ?? '{}')) as SparkSettings;
  }

  public async section(name: string): Promise<void> {
    await this.desktop.locator(`.nav-item[data-section="${name}"]`).click();
    await expect(this.desktop.locator(`[data-page="${name}"]`)).toBeVisible();
  }
}

async function open(context: BrowserContext, file: string): Promise<Page> {
  const page = await context.newPage();
  page.on('pageerror', error => {
    throw new Error(`${file}: ${error.message}`);
  });
  await page.goto(`/${file}`);
  return page;
}

export async function launch(context: BrowserContext, options: LaunchOptions = {}): Promise<SparkApp> {
  const settings: SparkSettings = { ...kDefaultSettings, uiLanguage: 'en', ...options.settings };
  const config: HarnessConfig = {
    gameRunning: options.gameRunning ?? false,
    clientRunning: options.clientRunning ?? true,
    settings: JSON.stringify(settings),
    version: kTestVersion,
  };
  await context.addInitScript(installFakeBridge, config);
  await context.addInitScript(version => localStorage.setItem('spark.changelogSeen', version), kTestVersion);
  await context.route('https://ddragon.leagueoflegends.com/**', route => route.abort());
  const background = await open(context, 'background.html');
  await expect.poll(() => background.evaluate(() => (window as unknown as { __e2e: { listening(n: string): number } }).__e2e.listening('message'))).toBeGreaterThan(0);
  const notices = options.notices === false ? null : await open(context, 'notices.html');
  const desktop = await open(context, 'desktop.html');
  await expect(desktop.locator('html')).toHaveAttribute('lang', settings.uiLanguage === 'auto' ? /.+/ : settings.uiLanguage);
  return new SparkApp(context, background, desktop, notices);
}

export async function expectAccessible(page: Page, include?: string): Promise<void> {
  let builder = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']);
  if (include) {
    builder = builder.include(include);
  }
  const results = await builder.analyze();
  const inactive = await page.evaluate(targets => targets.map(selector => !!document.querySelector(selector)?.closest('.is-disabled, [aria-disabled="true"], :disabled')),
    results.violations.flatMap(violation => violation.id === 'color-contrast' ? violation.nodes.map(node => String(node.target[0])) : []));
  let index = 0;
  for (const violation of results.violations) {
    if (violation.id === 'color-contrast') {
      violation.nodes = violation.nodes.filter(() => !inactive[index++]);
    }
  }
  results.violations = results.violations.filter(violation => violation.nodes.length > 0);
  const summary = results.violations.map(violation => `${violation.id} (${violation.impact}): ${violation.help}\n${violation.nodes.slice(0, 5).map(node => `  ${node.target.join(' ')}`).join('\n')}`);
  expect(summary, summary.join('\n')).toEqual([]);
}

export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => {
    const root = document.scrollingElement ?? document.documentElement;
    const offenders = [...document.querySelectorAll<HTMLElement>('body *')]
      .filter(element => element.offsetParent !== null && element.getBoundingClientRect().right > window.innerWidth + 1)
      .filter(element => !element.closest('[hidden], .visually-hidden'))
      .slice(0, 5)
      .map(element => `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ''}.${element.className}`);
    return { scroll: root.scrollWidth - root.clientWidth, offenders };
  });
  expect(overflow.offenders, overflow.offenders.join(', ')).toEqual([]);
  expect(overflow.scroll).toBeLessThanOrEqual(0);
}

export const test = base.extend<{ app: SparkApp; appOptions: LaunchOptions }>({
  appOptions: [{}, { option: true }],
  app: async ({ context, appOptions }, use) => {
    await use(await launch(context, appOptions));
  },
});

export { expect };

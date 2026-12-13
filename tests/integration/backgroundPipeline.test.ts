import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BackgroundApp } from '../../src/background/BackgroundApp';
import type { AlertKey } from '../../src/shared/alerts';
import { kHotkeys } from '../../src/shared/constants';
import { translate } from '../../src/shared/i18n';
import type { ProcessState } from '../../src/shared/bridge';
import { SparkSettings, kDefaultSettings } from '../../src/shared/settings';
import { campPayload, eventsPayload } from '../fixtures/gep';
import { FakeBridge } from '../support/fakeBridge';

const kInGame: ProcessState = { clientRunning: true, gameRunning: true };
const kIdle: ProcessState = { clientRunning: true, gameRunning: false };

const kMe = JSON.stringify({ riotId: 'Me#EUW', level: 6 });

const kLobby = JSON.stringify([
  { riotId: 'Me#EUW', riotIdGameName: 'Me', summonerName: 'Me#EUW', team: 'ORDER', position: 'MIDDLE' },
  { riotId: 'AllyJg#EUW', riotIdGameName: 'AllyJg', summonerName: 'AllyJg#EUW', team: 'ORDER', position: 'JUNGLE' },
  { riotId: 'EnemyMid#EUW', riotIdGameName: 'EnemyMid', summonerName: 'EnemyMid#EUW', team: 'CHAOS', position: 'MIDDLE' },
  { riotId: 'EnemyJg#EUW', riotIdGameName: 'EnemyJg', summonerName: 'EnemyJg#EUW', team: 'CHAOS', position: 'JUNGLE' },
]);

let fake: FakeBridge;

function settingsFile(overrides: Partial<SparkSettings> = {}): string {
  return JSON.stringify({ ...kDefaultSettings, gold: false, csCheck: false, ultimateReady: false, ...overrides });
}

async function launch(process: ProcessState, settings: string | null = settingsFile()): Promise<BackgroundApp> {
  fake = new FakeBridge({ process, settings });
  window.spark = fake;
  const app = new BackgroundApp();
  await app.start();
  await vi.advanceTimersByTimeAsync(0);
  return app;
}

function sendPlayers(): void {
  fake.info('live_client_data', 'active_player', kMe);
  fake.info('live_client_data', 'all_players', kLobby);
}

function camp(index: number, name: string, alive: boolean): void {
  fake.info('jungle_camps', `jungle_camp_${index}`, campPayload(name, alive));
}

async function tick(from: number, to: number, steps: Record<number, () => void> = {}): Promise<void> {
  for (let clock = from; clock <= to; clock++) {
    steps[clock]?.();
    fake.clock(clock);
    await vi.advanceTimersByTimeAsync(1000);
  }
  await vi.advanceTimersByTimeAsync(2000);
}

function callouts(): AlertKey[] {
  return fake.messagesTo('desktop', 'callout').map(item => item.key);
}

function spoken(): AlertKey[] {
  return fake.messagesTo('desktop', 'callout').filter(item => item.voice).map(item => item.key);
}

function noticeTexts(): string[] {
  return fake.messagesTo('notices', 'show_notice').map(item => item.text);
}

function lastTimers() {
  const all = fake.messagesTo('desktop', 'timers_update');
  return all[all.length - 1];
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))));
  vi.stubGlobal('AudioContext', undefined);
  localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('startup', () => {
  it('opens the settings window and stays quiet outside a match', async () => {
    await launch(kIdle);
    expect(fake.shownWindows).toEqual([false]);
    expect(fake.messagesTo('desktop', 'match_state')).toEqual([{ inMatch: false }]);
    await vi.advanceTimersByTimeAsync(5000);
    expect(callouts()).toEqual([]);
    expect(fake.featureRequests).toBe(1);
  });

  it('switches to the match and greets the player when the game is already running', async () => {
    await launch(kInGame);
    expect(fake.shownWindows).toEqual([true]);
    expect(fake.messagesTo('desktop', 'match_state')).toEqual([{ inMatch: true }]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(callouts()).toEqual(['appReady']);
  });

  it('falls back to the defaults and rewrites a corrupt settings file', async () => {
    await launch(kIdle, '{ not json');
    expect(JSON.parse(fake.written[0])).toEqual(kDefaultSettings);
  });

  it('keeps retrying the game features until the game accepts them', async () => {
    fake = new FakeBridge({ process: kInGame, settings: settingsFile(), features: { success: false, supported: [] } });
    window.spark = fake;
    void new BackgroundApp().start();
    await vi.advanceTimersByTimeAsync(0);
    expect(fake.featureRequests).toBe(1);
    await vi.advanceTimersByTimeAsync(5000);
    expect(fake.featureRequests).toBe(2);
    fake.features = { success: true, supported: [] };
    await vi.advanceTimersByTimeAsync(5000);
    await vi.advanceTimersByTimeAsync(20000);
    expect(fake.featureRequests).toBe(3);
  });
});

describe('a match seen from the start', () => {
  it('calls out objectives on time, with voice and on-screen notices', async () => {
    await launch(kInGame);
    await vi.advanceTimersByTimeAsync(1000);
    fake.clear();
    sendPlayers();
    await tick(1, 300, {
      10: () => camp(4, 'Scuttle Crab River Bot side', false),
      210: () => camp(4, 'Scuttle Crab River Bot side', true),
      300: () => camp(0, 'Dragon', true),
    });
    const keys = callouts().filter(key => key !== 'cannonWave');
    expect(keys).toEqual(['gankWindow', 'scuttleBotSpawn', 'dragonOneMinute', 'dragonSpawn']);
    expect(spoken()).toEqual(callouts());
    expect(noticeTexts()).toEqual(expect.arrayContaining([translate('en', 'notice.scuttleBotSpawn'), translate('en', 'notice.dragonSpawn')]));
    const timers = lastTimers();
    expect(timers.clock).toBe(300);
    expect(timers.team).toBe('ORDER');
    expect(timers.synced).toBe(true);
    expect(timers.dragonAlive).toBe(true);
    expect(timers.detectedRole).toBe('MIDDLE');
    expect(timers.eventsAvailable).toBe(true);
  });

  it('calls out a kill on the enemy jungler and warns before the respawn', async () => {
    await launch(kInGame);
    sendPlayers();
    await tick(1, 400);
    fake.clear();
    const kill = [{ EventID: 1, EventName: 'ChampionKill', EventTime: 401, VictimName: 'EnemyJg#EUW', KillerName: 'Me#EUW' }];
    const dead = JSON.stringify(JSON.parse(kLobby).map((p: { riotId: string }) => p.riotId === 'EnemyJg#EUW' ? { ...p, isDead: true, respawnTimer: 20 } : p));
    await tick(401, 425, {
      401: () => {
        fake.info('live_client_data', 'all_players', dead);
        fake.info('live_client_data', 'events', eventsPayload(kill));
      },
    });
    expect(callouts()).toEqual(['enemyJunglerDead', 'enemyJunglerRespawnSoon']);
  });

  it('holds minor callouts during a fight and releases them afterwards', async () => {
    await launch(kInGame);
    sendPlayers();
    await tick(1, 205, { 10: () => camp(4, 'Scuttle Crab River Bot side', false) });
    fake.clear();
    await tick(206, 215, {
      208: () => fake.gameEvent('physical_damage_dealt_to_champions'),
      210: () => camp(4, 'Scuttle Crab River Bot side', true),
    });
    expect(callouts()).not.toContain('scuttleBotSpawn');
    await tick(216, 240);
    expect(callouts()).toContain('scuttleBotSpawn');
  });
});

describe('starting Spark during a match', () => {
  it('stays silent about the past and rebuilds the timers', async () => {
    await launch(kInGame);
    await vi.advanceTimersByTimeAsync(1000);
    fake.clear();
    const history = [
      { EventID: 1, EventName: 'DragonKill', EventTime: 400, DragonType: 'Fire', KillerName: 'AllyJg#EUW', Stolen: 'False' },
      { EventID: 2, EventName: 'ChampionKill', EventTime: 700, VictimName: 'EnemyMid#EUW', KillerName: 'Me#EUW' },
    ];
    fake.clock(900);
    sendPlayers();
    fake.info('live_client_data', 'events', eventsPayload(history));
    camp(0, 'Dragon', true);
    camp(1, 'Baron', false);
    await tick(901, 910);
    expect(callouts()).toEqual([]);
    const timers = lastTimers();
    expect(timers.synced).toBe(true);
    expect(timers.dragonAlive).toBe(true);
    expect(timers.nextBaron).toBe(1200);
    expect(timers.nextCannon).toBe(915);
  });

  it('reports the timers as syncing until League sends the match data', async () => {
    await launch(kInGame);
    fake.clock(600);
    expect(lastTimers().synced).toBe(false);
    sendPlayers();
    fake.clock(601);
    expect(lastTimers().synced).toBe(true);
  });
});

describe('settings, mute and hotkeys', () => {
  it('saves settings from the desktop window and shares them with the overlay only', async () => {
    await launch(kInGame);
    fake.clear();
    fake.deliver('settings_update', { from: 'desktop', settings: { ...kDefaultSettings, dragon: false, volume: 40 } });
    expect(JSON.parse(fake.settingsContent ?? '{}')).toMatchObject({ dragon: false, volume: 40 });
    expect(fake.messagesTo('notices', 'settings_state')).toHaveLength(1);
    expect(fake.messagesTo('desktop', 'settings_state')).toHaveLength(0);
    sendPlayers();
    await tick(1, 300, { 300: () => camp(0, 'Dragon', true) });
    expect(callouts()).not.toContain('dragonSpawn');
    expect(callouts()).not.toContain('dragonOneMinute');
  });

  it('normalizes invalid settings before saving them', async () => {
    await launch(kIdle);
    fake.deliver('settings_update', { from: 'desktop', settings: { ...kDefaultSettings, volume: 900, uiLanguage: 'xx' } as unknown as SparkSettings });
    expect(JSON.parse(fake.settingsContent ?? '{}')).toMatchObject({ volume: 100, uiLanguage: 'auto' });
  });

  it('mutes every callout and tells the overlay', async () => {
    await launch(kInGame);
    sendPlayers();
    fake.clear();
    fake.deliver('mute_toggle', { from: 'notices' });
    expect(callouts()).toEqual(['muted']);
    expect(fake.messagesTo('notices', 'mute_state')).toEqual([{ muted: true }]);
    expect(lastTimers().muted).toBe(true);
    await tick(1, 300, { 300: () => camp(0, 'Dragon', true) });
    expect(callouts()).toEqual(['muted']);
    fake.pressHotkey(kHotkeys.mute);
    expect(callouts()).toEqual(['muted', 'unmuted']);
  });

  it('turns the on-screen notices off with the hotkey and tells both windows', async () => {
    await launch(kIdle);
    fake.clear();
    fake.pressHotkey(kHotkeys.notices);
    expect(fake.messagesTo('notices', 'settings_state')[0].notices).toBe(false);
    expect(fake.messagesTo('desktop', 'settings_state')[0].notices).toBe(false);
  });

  it('answers the windows when they ask for the current state', async () => {
    await launch(kIdle);
    fake.clear();
    fake.deliver('client_status_request', { from: 'desktop' });
    fake.deliver('settings_request', { from: 'notices' });
    expect(fake.messagesTo('desktop', 'client_status')).toEqual([{ leagueClient: true }]);
    expect(fake.messagesTo('desktop', 'match_state')).toEqual([{ inMatch: false }]);
    expect(fake.messagesTo('notices', 'settings_state')).toHaveLength(1);
    expect(fake.messagesTo('notices', 'mute_state')).toEqual([{ muted: false }]);
  });

  it('follows a role picked by the player', async () => {
    await launch(kInGame);
    sendPlayers();
    fake.deliver('role_override', { from: 'desktop', role: 'TOP' });
    expect(lastTimers().roleOverride).toBe('TOP');
    fake.deliver('role_override', { from: 'desktop', role: 'NOPE' as never });
    expect(lastTimers().roleOverride).toBeNull();
  });
});

describe('acknowledge mode', () => {
  it('keeps an objective on screen until the player acknowledges it', async () => {
    await launch(kInGame, settingsFile({ acknowledgeMode: true }));
    sendPlayers();
    await tick(1, 300, { 300: () => camp(0, 'Dragon', true) });
    const pending = fake.messagesTo('notices', 'pending_notices');
    const items = pending[pending.length - 1].items;
    expect(items.map(item => item.alert)).toEqual(['dragonSpawn']);
    expect(noticeTexts()).not.toContain(translate('en', 'notice.dragonSpawn'));
    fake.clear();
    await tick(301, 346);
    expect(spoken()).toContain('dragonStillUp');
    fake.deliver('notice_acknowledge', { from: 'notices', id: items[0].id });
    expect(fake.messagesTo('notices', 'pending_notices').pop()?.items).toEqual([]);
  });

  it('drops the reminder when the objective is taken', async () => {
    await launch(kInGame, settingsFile({ acknowledgeMode: true }));
    sendPlayers();
    await tick(1, 300, { 300: () => camp(0, 'Dragon', true) });
    await tick(301, 310, { 305: () => camp(0, 'Dragon', false) });
    expect(fake.messagesTo('notices', 'pending_notices').pop()?.items).toEqual([]);
  });
});

describe('end of the match', () => {
  it('resets everything and returns to the settings window', async () => {
    await launch(kInGame, settingsFile({ acknowledgeMode: true }));
    sendPlayers();
    await tick(1, 300, { 300: () => camp(0, 'Dragon', true) });
    fake.clear();
    fake.setProcess(kIdle);
    expect(fake.shownWindows.pop()).toBe(false);
    expect(fake.messagesTo('desktop', 'match_state')).toEqual([{ inMatch: false }]);
    expect(fake.messagesTo('notices', 'pending_notices').pop()?.items).toEqual([]);
    fake.clear();
    fake.setProcess(kInGame);
    await vi.advanceTimersByTimeAsync(0);
    expect(fake.messagesTo('desktop', 'match_state')).toEqual([{ inMatch: true }]);
    fake.clock(1);
    expect(lastTimers().synced).toBe(false);
    expect(lastTimers().nextDragon).toBe(300);
  });
});

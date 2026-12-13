import { describe, expect, it } from 'vitest';
import { MatchTracker, kCampBaselineSeconds, kSyncGraceSeconds } from '../src/background/match/MatchTracker';
import { RespawnTimer } from '../src/background/match/objectives';
import { PlayerInfo } from '../src/background/match/players';
import { infoUpdatesFrom } from '../src/main/gepInfo';
import { ProcessMonitor } from '../src/main/ProcessMonitor';
import type { AlertKey } from '../src/shared/alerts';
import { SparkSettings, kDefaultSettings } from '../src/shared/settings';
import { campPayload, eventsPayload } from './fixtures/gep';

function player(name: string, team: 'ORDER' | 'CHAOS', position: string, extra: Partial<PlayerInfo> = {}): PlayerInfo {
  return { riotId: `${name}#EUW`, riotIdGameName: name, summonerName: `${name}#EUW`, team, position, ...extra };
}

function lobby(overrides: Record<string, Partial<PlayerInfo>> = {}): string {
  const base = [
    player('Me', 'ORDER', 'MIDDLE'),
    player('AllyJg', 'ORDER', 'JUNGLE'),
    player('AllyBot', 'ORDER', 'BOTTOM'),
    player('EnemyMid', 'CHAOS', 'MIDDLE'),
    player('EnemyJg', 'CHAOS', 'JUNGLE'),
    player('EnemyBot', 'CHAOS', 'BOTTOM'),
  ];
  return JSON.stringify(base.map(p => ({ ...p, ...(overrides[p.riotIdGameName ?? ''] ?? {}) })));
}

const kMe = JSON.stringify({ riotId: 'Me#EUW', level: 12 });

const kHistory = [
  { EventID: 1, EventName: 'MinionsSpawning', EventTime: 65 },
  { EventID: 2, EventName: 'DragonKill', EventTime: 400, DragonType: 'Fire', KillerName: 'AllyJg#EUW', Stolen: 'False' },
  { EventID: 3, EventName: 'TurretKilled', EventTime: 610, TurretKilled: 'Turret_T2_C_05_A', KillerName: 'Me#EUW' },
  { EventID: 4, EventName: 'ChampionKill', EventTime: 700, VictimName: 'EnemyMid#EUW', KillerName: 'Me#EUW' },
  { EventID: 5, EventName: 'ChampionKill', EventTime: 820, VictimName: 'EnemyJg#EUW', KillerName: 'AllyJg#EUW' },
  { EventID: 6, EventName: 'HeraldKill', EventTime: 850, KillerName: 'AllyJg#EUW' },
];

const kCamps: Record<string, unknown> = {
  jungle_camp_0: campPayload('Dragon', true),
  jungle_camp_1: campPayload('Baron', false),
  jungle_camp_2: campPayload('Red West', true),
  jungle_camp_3: campPayload('Blue East', true),
  jungle_camp_4: campPayload('Scuttle Crab River Bot side', true),
  jungle_camp_5: campPayload('Scuttle Crab River Top side', false),
  jungle_camp_6: campPayload('Rift Herald', false),
  jungle_camp_7: campPayload('VoidGrubs', false),
};

interface Join {
  match: MatchTracker;
  alerts: AlertKey[];
}

function settingsWith(overrides: Partial<SparkSettings> = {}): SparkSettings {
  return { ...kDefaultSettings, gold: false, ...overrides };
}

function joinAt(clock: number, options: { settings?: SparkSettings; players?: string; events?: object[]; camps?: Record<string, unknown>; dataFirst?: boolean } = {}): Join {
  const settings = options.settings ?? settingsWith();
  const match = new MatchTracker(() => settings);
  const alerts: AlertKey[] = [];
  const sendData = () => {
    match.onActivePlayer(kMe);
    alerts.push(...match.onAllPlayers(options.players ?? lobby()));
    alerts.push(...match.onLiveEvents(eventsPayload(options.events ?? kHistory)));
    alerts.push(...match.onJungleCamps(options.camps ?? kCamps));
  };
  if (options.dataFirst ?? true) {
    sendData();
    alerts.push(...match.onClock(clock));
  } else {
    alerts.push(...match.onClock(clock));
    sendData();
  }
  return { match, alerts };
}

function run(match: MatchTracker, from: number, to: number, steps: Record<number, (m: MatchTracker) => AlertKey[]> = {}): string[] {
  const log: string[] = [];
  for (let clock = from; clock <= to; clock++) {
    const alerts = [...match.onClock(clock), ...(steps[clock]?.(match) ?? [])];
    log.push(...alerts.map(alert => `${clock} ${alert}`));
  }
  return log.filter(line => !line.endsWith('cannonWave'));
}

describe('starting Spark during a match', () => {
  it('stays silent when the game data arrives before the match clock', () => {
    const { match, alerts } = joinAt(900);
    expect(alerts).toEqual([]);
    expect(match.synced).toBe(true);
    expect(match.joinedLate).toBe(true);
    expect(run(match, 901, 905)).toEqual([]);
  });

  it('stays silent when the match clock arrives before the game data', () => {
    const { match, alerts } = joinAt(900, { dataFirst: false });
    expect(alerts).toEqual([]);
    expect(match.synced).toBe(true);
    expect(run(match, 901, 905)).toEqual([]);
  });

  it('waits for the players before reading past events, so kills keep their team', () => {
    const settings = settingsWith();
    const match = new MatchTracker(() => settings);
    match.onClock(900);
    match.onLiveEvents(eventsPayload(kHistory));
    match.onJungleCamps(kCamps);
    expect(match.synced).toBe(false);
    expect(match.snapshot(false).synced).toBe(false);
    match.onActivePlayer(kMe);
    expect(match.onAllPlayers(lobby())).toEqual([]);
    expect(match.synced).toBe(true);
    expect(match.snapshot(false).dragonAlive).toBe(true);
  });

  it('catches up on objectives, camps and timers already in progress', () => {
    const { match } = joinAt(900);
    const snapshot = match.snapshot(false);
    expect(snapshot.synced).toBe(true);
    expect(snapshot.clock).toBe(900);
    expect(snapshot.team).toBe('ORDER');
    expect(snapshot.dragonAlive).toBe(true);
    expect(snapshot.nextDragon).toBeNull();
    expect(snapshot.nextBaron).toBe(1200);
    expect(snapshot.nextCannon).toBe(915);
    expect(snapshot.detectedRole).toBe('MIDDLE');
  });

  it('rebuilds the dragon timer and the Elder from past kills', () => {
    const drakes = [1, 2, 3, 4].map(n => ({ EventID: 10 + n, EventName: 'DragonKill', EventTime: 300 * n + 30, DragonType: 'Fire', KillerName: 'AllyJg#EUW' }));
    const camps = { jungle_camp_0: campPayload('Dragon', false) };
    const { match, alerts } = joinAt(1300, { events: drakes, camps });
    expect(alerts).toEqual([]);
    const snapshot = match.snapshot(false);
    expect(snapshot.nextDragonIsElder).toBe(true);
    expect(snapshot.nextDragon).toBe(1230 + 360);
  });

  it('shows an objective timer as unknown instead of up when nothing says so', () => {
    const { match } = joinAt(1500, { events: [], camps: {} });
    const snapshot = match.snapshot(false);
    expect(snapshot.dragonAlive).toBe(false);
    expect(snapshot.nextDragon).toBeNull();
    expect(snapshot.nextBaron).toBeNull();
  });

  it('keeps the baron timer from a past kill', () => {
    const events = [{ EventID: 1, EventName: 'BaronKill', EventTime: 1250, KillerName: 'EnemyJg#EUW' }];
    const { match, alerts } = joinAt(1400, { events, camps: { jungle_camp_1: campPayload('Baron', false) } });
    expect(alerts).toEqual([]);
    expect(match.snapshot(false).nextBaron).toBe(1610);
  });

  it('does not call out past deaths, even after the respawn wait', () => {
    const { match, alerts } = joinAt(900);
    expect(alerts).toEqual([]);
    expect(run(match, 901, 960)).toEqual([]);
  });

  it('warns when an enemy jungler who was already dead at the start is about to respawn', () => {
    const players = lobby({ EnemyJg: { isDead: true, respawnTimer: 20 } });
    const events = [...kHistory, { EventID: 7, EventName: 'ChampionKill', EventTime: 880, VictimName: 'EnemyJg#EUW', KillerName: 'Me#EUW' }];
    const { match, alerts } = joinAt(900, { players, events });
    expect(alerts).toEqual([]);
    expect(run(match, 901, 930)).toEqual(['910 enemyJunglerRespawnSoon']);
  });

  it('tracks the enemy jungler respawn even when the kill event is missing', () => {
    const players = lobby({ EnemyJg: { isDead: true, respawnTimer: 30 } });
    const { match, alerts } = joinAt(900, { players, events: [] });
    expect(alerts).toEqual([]);
    expect(run(match, 901, 930)).toEqual(['920 enemyJunglerRespawnSoon']);
  });

  it('still announces what happened a moment before the start', () => {
    const events = [{ EventID: 1, EventName: 'DragonKill', EventTime: 895, DragonType: 'Fire', KillerName: 'AllyJg#EUW' }];
    const { alerts } = joinAt(900, { events, camps: { jungle_camp_0: campPayload('Dragon', false) } });
    expect(alerts).toEqual(['dragonSlain']);
  });

  it('does not replay cannon waves, the gank window or CS checks that are already past', () => {
    const { match, alerts } = joinAt(905, { settings: settingsWith({ csCheck: true, gankWarning: true }) });
    expect(alerts).toEqual([]);
    expect(run(match, 906, 914)).toEqual([]);
    expect(match.onClock(915)).toEqual(['cannonWave']);
  });

  it('skips the one minute warning when less than a minute is left at the start', () => {
    const { match, alerts } = joinAt(280, { events: [], camps: {} });
    expect(alerts).toEqual([]);
    const log = run(match, 281, 301, { 300: m => m.onJungleCamps({ jungle_camp_0: campPayload('Dragon', true) }) });
    expect(log).toEqual(['300 dragonSpawn']);
  });

  it('announces respawns of camps that were known at the start', () => {
    const { match } = joinAt(900);
    const log = run(match, 901, 1100, {
      960: m => m.onJungleCamps({ jungle_camp_4: campPayload('Scuttle Crab River Bot side', false) }),
      1050: m => m.onJungleCamps({ jungle_camp_4: campPayload('Scuttle Crab River Bot side', true) }),
      1060: m => m.onJungleCamps({ jungle_camp_5: campPayload('Scuttle Crab River Top side', true) }),
    });
    expect(log).toEqual(['1050 scuttleBotSpawn', '1060 scuttleTopSpawn']);
  });

  it('announces the first spawn of an objective once the start has settled', () => {
    const { match } = joinAt(1150, { events: [], camps: {} });
    const log = run(match, 1151, 1200, {
      [1150 + kCampBaselineSeconds - 1]: m => m.onJungleCamps({ jungle_camp_6: campPayload('Rift Herald', false) }),
      1200: m => m.onJungleCamps({ jungle_camp_1: campPayload('Baron', true) }),
    });
    expect(log).toEqual(['1200 baronSpawn']);
  });

  it('marks camps already taken so their reminders never start', () => {
    const { match } = joinAt(900);
    expect(match.isGone('scuttleTop')).toBe(true);
    expect(match.isGone('riftHerald')).toBe(true);
    expect(match.isGone('scuttleBot')).toBe(false);
  });

  it('keeps the normal start unchanged when Spark sees the match from the beginning', () => {
    const settings = settingsWith();
    const match = new MatchTracker(() => settings);
    match.onActivePlayer(kMe);
    match.onAllPlayers(lobby());
    match.onClock(1);
    expect(match.joinedLate).toBe(false);
    const log = run(match, 2, 300, {
      10: m => m.onJungleCamps({ b: campPayload('Scuttle Crab River Bot side', false) }),
      100: m => m.onJungleCamps({ a: campPayload('Red West', true) }),
      210: m => m.onJungleCamps({ b: campPayload('Scuttle Crab River Bot side', true) }),
      300: m => m.onJungleCamps({ c: campPayload('Dragon', true) }),
    });
    expect(log).toEqual(['165 gankWindow', '210 scuttleBotSpawn', '240 dragonOneMinute', '300 dragonSpawn']);
  });

  it('syncs without the players after a grace period so the timers never hang', () => {
    const settings = settingsWith();
    const match = new MatchTracker(() => settings);
    match.onClock(900);
    match.onJungleCamps(kCamps);
    run(match, 901, 900 + kSyncGraceSeconds - 1);
    expect(match.synced).toBe(false);
    expect(match.onClock(900 + kSyncGraceSeconds)).toEqual([]);
    expect(match.synced).toBe(true);
    expect(match.snapshot(false).dragonAlive).toBe(true);
  });

  it('starts over cleanly when a new match begins', () => {
    const { match } = joinAt(900);
    match.onClock(0);
    expect(match.synced).toBe(false);
    expect(match.joinedLate).toBe(false);
    match.onAllPlayers(lobby());
    expect(match.synced).toBe(true);
    expect(match.snapshot(false).nextDragon).toBe(300);
  });
});

describe('one minute objective warning', () => {
  it('warns once when a minute is left and skips it when the minute was missed', () => {
    const timer = new RespawnTimer(300);
    expect(timer.tickOneMinuteWarning(239)).toBe(false);
    expect(timer.tickOneMinuteWarning(240)).toBe(true);
    expect(timer.tickOneMinuteWarning(241)).toBe(false);
    const late = new RespawnTimer(300);
    expect(late.tickOneMinuteWarning(245)).toBe(true);
    const missed = new RespawnTimer(300);
    expect(missed.tickOneMinuteWarning(270)).toBe(false);
    expect(missed.tickOneMinuteWarning(271)).toBe(false);
  });
});

describe('reading the game state on registration', () => {
  it('turns the current game info into info updates', () => {
    const info = {
      jungle_camps: { jungle_camp_0: campPayload('Dragon', true) },
      live_client_data: { all_players: '[]', events: '{"Events":[]}' },
      game_info: { gold: '{"gold":1200}', minionKills: '84' },
      match_info: { pseudo_match_id: 'abc' },
    };
    expect(infoUpdatesFrom(info)).toEqual([
      { category: 'jungle_camps', key: 'jungle_camp_0', value: campPayload('Dragon', true) },
      { category: 'live_client_data', key: 'all_players', value: '[]' },
      { category: 'live_client_data', key: 'events', value: '{"Events":[]}' },
      { category: 'game_info', key: 'gold', value: '{"gold":1200}' },
      { category: 'game_info', key: 'minionKills', value: '84' },
    ]);
  });

  it('accepts the result wrapped in res or info and ignores anything else', () => {
    const inner = { game_info: { gold: '{"gold":10}' } };
    expect(infoUpdatesFrom({ success: true, res: inner })).toHaveLength(1);
    expect(infoUpdatesFrom({ info: inner })).toHaveLength(1);
    expect(infoUpdatesFrom(null)).toEqual([]);
    expect(infoUpdatesFrom('nope')).toEqual([]);
    expect(infoUpdatesFrom({ jungle_camps: 'broken', game_info: { gold: null } })).toEqual([]);
  });
});

describe('process state at startup', () => {
  it('answers with the default state when the first check takes too long', async () => {
    const monitor = new ProcessMonitor(() => undefined);
    await expect(monitor.checkedState(10)).resolves.toEqual({ clientRunning: false, gameRunning: false });
  });
});

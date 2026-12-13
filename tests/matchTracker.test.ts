import { describe, expect, it } from 'vitest';
import type { AlertKey } from '../src/shared/alerts';
import { MatchTracker } from '../src/background/match/MatchTracker';
import { SparkSettings, kDefaultSettings } from '../src/shared/settings';
import { campPayload, eventsPayload, kActivePlayerRaw, kAllPlayersRaw } from './fixtures/gep';

type Step = (tracker: MatchTracker) => AlertKey[] | void;

function simulate(settings: SparkSettings, until: number, steps: Record<number, Step[]>): string[] {
  const tracker = new MatchTracker(() => settings);
  const log: string[] = [];
  for (let clock = 0; clock <= until; clock++) {
    const alerts = [...tracker.onClock(clock)];
    for (const step of steps[clock] ?? []) {
      alerts.push(...(step(tracker) ?? []));
    }
    for (const alert of alerts) {
      log.push(`${Math.floor(clock / 60)}:${String(clock % 60).padStart(2, '0')} ${alert}`);
    }
  }
  return log;
}

const camp = (name: string, alive: boolean): Step => t => t.onJungleCamps({ [name]: campPayload(name, alive) });
const events: object[] = [];
const event = (e: object): Step => t => {
  events.push(e);
  return t.onLiveEvents(eventsPayload(events));
};

describe('MatchTracker full match', () => {
  it('produces the expected alert timeline', () => {
    events.length = 0;
    const settings = { ...kDefaultSettings, gold: true };
    const log = simulate(settings, 1500, {
      5: [t => t.onActivePlayer(kActivePlayerRaw), t => t.onAllPlayers(kAllPlayersRaw)],
      10: [camp('Red West', false), camp('Red East', false), camp('Scuttle Crab River Top side', false)],
      55: [camp('Red West', true), camp('Red East', true)],
      175: [camp('Scuttle Crab River Top side', true)],
      300: [camp('Dragon', true)],
      330: [camp('Dragon', false), event({ EventID: 1, EventName: 'DragonKill', EventTime: 329.5, DragonType: 'Fire', KillerName: 'TeoHcs#EUW', Stolen: 'False' })],
      331: [t => t.onLiveEvents(eventsPayload(events))],
      480: [camp('VoidGrubs', true)],
      500: [t => t.onGold('3100')],
      501: [t => t.onGold('3150')],
      900: [camp('Rift Herald', true)],
      1200: [camp('Baron', true)],
      1300: [camp('Baron', false), event({ EventID: 2, EventName: 'BaronKill', EventTime: 1299, KillerName: 'Akali Bot' })],
    }).filter(line => !line.endsWith('cannonWave'));

    expect(log).toEqual([
      '2:45 gankWindow',
      '2:55 scuttleTopSpawn',
      '4:00 dragonOneMinute',
      '5:00 dragonSpawn',
      '5:30 dragonSlain',
      '8:00 voidgrubsSpawn',
      '8:20 gold',
      '9:30 dragonOneMinute',
      '15:00 riftHeraldSpawn',
      '19:00 baronOneMinute',
      '20:00 baronSpawn',
      '21:40 baronSlain',
    ]);
  });

  it('skips the first buff spawn on both sides but keeps scuttles and respawns', () => {
    const log = simulate({ ...kDefaultSettings, cannonWave: false }, 900, {
      5: [t => t.onActivePlayer(kActivePlayerRaw), t => t.onAllPlayers(kAllPlayersRaw)],
      10: [camp('Red West', false), camp('Blue East', false), camp('Scuttle Crab River Bot side', false)],
      90: [camp('Red West', true), camp('Blue East', true)],
      210: [camp('Scuttle Crab River Bot side', true)],
      300: [camp('Red West', false), camp('Blue East', false)],
      600: [camp('Red West', true), camp('Blue East', true)],
    }).filter(line => !line.includes('dragon'));
    expect(log).toEqual(['2:45 gankWindow', '3:30 scuttleBotSpawn', '10:00 redSpawn', '10:00 enemyBlueSpawn']);
  });

  it('knows the late game phase from the minute or the player level, whichever comes first', () => {
    const settings = { ...kDefaultSettings, lateGameQuiet: true, lateGameMinute: 20, lateGameLevel: 11 };
    const tracker = new MatchTracker(() => settings);
    tracker.onClock(600);
    expect(tracker.isQuietPhase()).toBe(false);
    tracker.onActivePlayer(JSON.stringify({ riotId: 'TeoHcs#EUW', level: 11 }));
    expect(tracker.isQuietPhase()).toBe(true);
    tracker.reset();
    tracker.onClock(1199);
    expect(tracker.isQuietPhase()).toBe(false);
    tracker.onClock(1200);
    expect(tracker.isQuietPhase()).toBe(true);
    settings.lateGameQuiet = false;
    expect(tracker.isQuietPhase()).toBe(false);
  });

  it('marks gold gone once it drops below the threshold', () => {
    const tracker = new MatchTracker(() => kDefaultSettings);
    expect(tracker.onGold('3200')).toEqual(['gold']);
    expect(tracker.isGone('gold')).toBe(false);
    expect(tracker.takeGone()).toEqual([]);
    tracker.onGold('900');
    expect(tracker.isGone('gold')).toBe(true);
    expect(tracker.takeGone()).toEqual(['gold']);
  });

  it('stops cannon alerts at the configured minute', () => {
    const log = simulate({ ...kDefaultSettings, cannonStopMinute: 5 }, 600, {}).filter(line => line.endsWith('cannonWave'));
    expect(log).toEqual(['1:30 cannonWave', '3:00 cannonWave', '4:30 cannonWave']);
  });

  it('stays silent when every alert is disabled', () => {
    const off = Object.fromEntries(Object.entries(kDefaultSettings).map(([k, v]) => [k, typeof v === 'boolean' ? false : v]));
    const log = simulate(off as unknown as SparkSettings, 400, {
      55: [camp('Red West', true)],
      300: [camp('Dragon', true)],
    });
    expect(log).toEqual([]);
  });

  it('does not replay past events when the app starts mid game', () => {
    const tracker = new MatchTracker(() => kDefaultSettings);
    tracker.onActivePlayer(kActivePlayerRaw);
    tracker.onAllPlayers(kAllPlayersRaw);
    tracker.onClock(700);
    const alerts = tracker.onLiveEvents(eventsPayload([{ EventID: 1, EventName: 'DragonKill', EventTime: 330, DragonType: 'Fire', KillerName: 'X' }]));
    expect(alerts).toEqual([]);
    expect(tracker.snapshot(false).nextDragon).toBe(630);
  });

  it('resets when the clock goes back for a new game', () => {
    const tracker = new MatchTracker(() => kDefaultSettings);
    tracker.onActivePlayer(kActivePlayerRaw);
    tracker.onAllPlayers(kAllPlayersRaw);
    tracker.onClock(1500);
    tracker.onClock(1);
    const snapshot = tracker.snapshot(false);
    expect(snapshot.clock).toBe(1);
    expect(snapshot.team).toBeNull();
    expect(snapshot.nextDragon).toBe(300);
  });

  it('exposes a timers snapshot', () => {
    const tracker = new MatchTracker(() => kDefaultSettings);
    tracker.onActivePlayer(kActivePlayerRaw);
    tracker.onAllPlayers(kAllPlayersRaw);
    tracker.onClock(412);
    tracker.onGold('1559');
    expect(tracker.snapshot(true)).toEqual({
      clock: 412,
      team: 'ORDER',
      nextDragon: null,
      nextDragonIsElder: false,
      dragonAlive: false,
      nextBaron: 1200,
      baronAlive: false,
      nextCannon: 450,
      gold: 1559,
      muted: true,
      eventsAvailable: true,
      synced: true,
      detectedRole: null,
      roleOverride: null,
    });
    expect(tracker.snapshot(false, false).eventsAvailable).toBe(false);
  });
});

describe('MatchTracker sync state', () => {
  it('is not synced until the first match clock and the players, and again after a reset', () => {
    const tracker = new MatchTracker(() => kDefaultSettings);
    expect(tracker.snapshot(false).synced).toBe(false);
    tracker.onClock(12);
    expect(tracker.snapshot(false).synced).toBe(false);
    tracker.onAllPlayers(kAllPlayersRaw);
    expect(tracker.snapshot(false).synced).toBe(true);
    tracker.reset();
    expect(tracker.snapshot(false).synced).toBe(false);
  });

  it('syncs without the players once the grace period has passed', () => {
    const tracker = new MatchTracker(() => kDefaultSettings);
    tracker.onClock(12);
    tracker.onClock(16);
    expect(tracker.snapshot(false).synced).toBe(false);
    tracker.onClock(17);
    expect(tracker.snapshot(false).synced).toBe(true);
  });
});
